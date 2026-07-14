import bcrypt from "bcryptjs";
import crypto from "crypto";
import ldap from "ldapjs";
import { Op, Transaction } from "sequelize";
import {
  AuthDomain,
  SecurityPolicy,
  User,
  UserRole,
  UserSession,
  sequelize
} from "../../model/Authentication";
import { recordAudit, recordLoginAttempt, RequestInfo } from "./audit.service";
import { getGroupIdsFromTokenClaims, syncEntraGroupsToRoles } from "./entraGroup.service";
import type { EntraClaims } from "./entraToken.service";
import { verifyEntraAccessToken } from "./entraToken.service";
import { findOrCreateUserFromEntraClaims } from "./entraUserSync.service";
import { getUserPermissions, getUserRoles } from "./permission.service";
import { sanitizeUser } from "../../utils/Authentication/sanitize";

const hashRefreshToken = (refreshToken: string): Buffer =>
  crypto.createHash("sha256").update(refreshToken).digest();

const createRefreshToken = (): string => crypto.randomBytes(48).toString("hex");

const isMissingSecurityPoliciesTableError = (error: unknown): boolean => {
  const message =
    typeof error === "object" && error && "message" in error
      ? String((error as { message?: string }).message || "")
      : "";

  return (
    message.includes("Invalid object name") &&
    (message.includes("SecurityPolicies") || message.includes("dbo.SecurityPolicies"))
  );
};

const getPolicyValue = async (code: string, defaultValue: string): Promise<string> => {
  try {
    const policy = await SecurityPolicy.findOne({ where: { PolicyCode: code, IsActive: true } });
    return policy?.PolicyValue ?? defaultValue;
  } catch (error) {
    if (isMissingSecurityPoliciesTableError(error)) {
      console.warn(
        `SecurityPolicies table is missing; using default value for policy ${code}`
      );
      return defaultValue;
    }

    throw error;
  }
};

const getBooleanPolicy = async (code: string, defaultValue: boolean): Promise<boolean> => {
  const value = await getPolicyValue(code, String(defaultValue));
  return String(value).toLowerCase() === "true";
};

const getNumberPolicy = async (code: string, defaultValue: number): Promise<number> => {
  const value = Number(await getPolicyValue(code, String(defaultValue)));
  return Number.isFinite(value) ? value : defaultValue;
};

const ensureUserIsActive = (user: User): void => {
  if (!user.IsActive) {
    throw new Error("User is inactive");
  }
};

const ensureUserCanLogin = (user: User): void => {
  ensureUserIsActive(user);

  if (user.IsLocked && user.LockoutUntil && user.LockoutUntil > new Date()) {
    throw new Error("User account is locked");
  }
};

const createSession = async (
  userId: number,
  refreshToken: string,
  requestInfo: RequestInfo,
  transaction: Transaction
): Promise<UserSession> => {
  const refreshTokenDays = Number(process.env.REFRESH_TOKEN_DAYS || 7);
  const expiresAt = new Date(Date.now() + refreshTokenDays * 24 * 60 * 60 * 1000);

  return UserSession.create(
    {
      UserId: userId,
      RefreshTokenHash: hashRefreshToken(refreshToken),
      IpAddress: requestInfo.ipAddress ?? null,
      UserAgent: requestInfo.userAgent ?? null,
      ExpiresAt: expiresAt,
      IsRevoked: false,
      LastUsedAt: new Date()
    },
    { transaction }
  );
};

const mapRoleDto = (roles: Awaited<ReturnType<typeof getUserRoles>>) =>
  roles.map((role) => ({
    Id: role.Id,
    Name: role.Name,
    Description: role.Description
  }));

const mapPermissionDto = (permissions: Awaited<ReturnType<typeof getUserPermissions>>) =>
  permissions.map((permission) => ({
    Id: permission.Id,
    Code: permission.Code,
    Module: permission.Module,
    ActionName: permission.ActionName,
    Description: permission.Description
  }));

const bindWithLdap = async (
  ldapUrl: string,
  principal: string,
  password: string
): Promise<void> => {
  const client = ldap.createClient({
    url: ldapUrl,
    timeout: 10000,
    connectTimeout: 10000,
    idleTimeout: 10000
  });

  await new Promise<void>((resolve, reject) => {
    client.bind(principal, password, (error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  }).finally(() => {
    client.unbind();
  });
};

const getLdapConnectionSettings = async (requestedDomain: string | null) => {
  const domain = requestedDomain?.trim() || null;
  const authDomain = domain
    ? await AuthDomain.findOne({
        where: {
          DomainName: domain,
          IsActive: true
        }
      })
    : null;

  const ldapServer =
    authDomain?.LdapServer?.trim() || String(process.env.AD_LDAP_SERVER || "").trim();
  const ldapPort = Number(authDomain?.LdapPort || process.env.AD_LDAP_PORT || 389);
  const useTls =
    authDomain?.AuthMethod === "LDAPS" ||
    String(process.env.AD_LDAP_USE_TLS || "false").toLowerCase() === "true";

  if (!ldapServer) {
    throw new Error("AD authentication is not configured (missing LDAP server)");
  }

  return {
    authDomain,
    ldapUrl: `${useTls ? "ldaps" : "ldap"}://${ldapServer}:${ldapPort}`,
    requestedDomain: domain
  };
};

const buildLdapBindPrincipals = (
  identifierVariants: string[],
  requestedDomain: string | null,
  netbiosName: string | null
): string[] => {
  const principals = new Set<string>();

  for (const identifier of identifierVariants) {
    if (!identifier) continue;

    principals.add(identifier);

    if (identifier.includes("@") || identifier.includes("\\")) {
      continue;
    }

    if (requestedDomain) {
      principals.add(`${identifier}@${requestedDomain}`);
      principals.add(`${requestedDomain}\\${identifier}`);
    }

    if (netbiosName) {
      principals.add(`${netbiosName}\\${identifier}`);
    }
  }

  return Array.from(principals);
};

const verifyAdPassword = async (
  usernameOrEmail: string,
  password: string,
  requestedDomain: string | null
): Promise<void> => {
  const lowerIdentifier = usernameOrEmail.trim().toLowerCase();
  const identifierVariants = Array.from(
    new Set(
      [
        lowerIdentifier,
        lowerIdentifier.includes("\\") ? lowerIdentifier.split("\\").pop() || "" : "",
        lowerIdentifier.includes("@") ? lowerIdentifier.split("@")[0] : ""
      ].filter(Boolean)
    )
  );

  const settings = await getLdapConnectionSettings(requestedDomain);
  const principals = buildLdapBindPrincipals(
    identifierVariants,
    settings.requestedDomain,
    settings.authDomain?.NetbiosName || null
  );

  let lastError: unknown = null;
  for (const principal of principals) {
    try {
      await bindWithLdap(settings.ldapUrl, principal, password);
      return;
    } catch (error) {
      lastError = error;
    }
  }

  const ldapMessage =
    typeof lastError === "object" && lastError && "message" in lastError
      ? String((lastError as { message?: string }).message || "")
      : "";

  if (ldapMessage) {
    console.warn("AD bind rejected credentials", {
      domain: settings.requestedDomain,
      ldapUrl: settings.ldapUrl,
      reason: ldapMessage
    });
  }

  throw new Error("Invalid username or password");
};

export const loginWithEntraToken = async (
  token: string,
  requestInfo: RequestInfo
): Promise<{
  user: Record<string, unknown>;
  roles: Array<Record<string, unknown>>;
  permissions: Array<Record<string, unknown>>;
  sessionId: string;
  refreshToken: string;
}> => {
  const claims = await verifyEntraAccessToken(token);

  return sequelize.transaction(async (transaction: Transaction) => {
    const user = await findOrCreateUserFromEntraClaims(claims, transaction);
    ensureUserCanLogin(user);

    const groupIds = await getGroupIdsFromTokenClaims(claims, token);
    if (user.AuthDomainId && groupIds.length) {
      await syncEntraGroupsToRoles(user.Id, user.AuthDomainId, groupIds, transaction);
    }

    user.LastLoginAt = new Date();
    await user.save({ transaction });

    const roles = await getUserRoles(user.Id);
    const permissions = await getUserPermissions(user.Id);

    const refreshToken = createRefreshToken();
    const session = await createSession(user.Id, refreshToken, requestInfo, transaction);

    await recordLoginAttempt({
      userId: user.Id,
      username: user.Username,
      email: user.Email,
      authProvider: "SSO",
      isSuccessful: true,
      requestInfo
    });

    await recordAudit({
      actorUserId: user.Id,
      action: "AUTH_SSO_LOGIN",
      module: "AUTH",
      entityName: "User",
      entityId: String(user.Id),
      status: "SUCCESS",
      newData: {
        oid: claims.oid,
        tid: claims.tid,
        authDomainId: user.AuthDomainId,
        groupCount: groupIds.length
      },
      requestInfo
    });

    return {
      user: sanitizeUser(user),
      roles: mapRoleDto(roles),
      permissions: mapPermissionDto(permissions),
      sessionId: session.Id,
      refreshToken
    };
  });
};

export const getCurrentUserProfile = async (userId: number): Promise<{
  user: Record<string, unknown>;
  roles: Array<Record<string, unknown>>;
  permissions: Array<Record<string, unknown>>;
}> => {
  const user = await User.findByPk(userId);
  if (!user) {
    throw new Error("User not found");
  }

  ensureUserCanLogin(user);

  const roles = await getUserRoles(userId);
  const permissions = await getUserPermissions(userId);

  return {
    user: sanitizeUser(user),
    roles: mapRoleDto(roles),
    permissions: mapPermissionDto(permissions)
  };
};

export const logout = async (
  userId: number,
  sessionId: string,
  requestInfo: RequestInfo
): Promise<void> => {
  const session = await UserSession.findOne({
    where: {
      Id: sessionId,
      UserId: userId,
      IsRevoked: false
    }
  });

  if (!session) {
    return;
  }

  session.IsRevoked = true;
  session.RevokedAt = new Date();
  session.RevokedReason = "LOGOUT";
  await session.save();

  await recordAudit({
    actorUserId: userId,
    action: "AUTH_LOGOUT",
    module: "AUTH",
    entityName: "UserSession",
    entityId: sessionId,
    status: "SUCCESS",
    requestInfo
  });
};

export const refreshSession = async (
  refreshToken: string,
  requestInfo: RequestInfo
): Promise<{ refreshToken: string; session: UserSession }> => {
  const incomingHash = hashRefreshToken(refreshToken);

  const session = await UserSession.findOne({
    where: {
      RefreshTokenHash: incomingHash,
      IsRevoked: false,
      ExpiresAt: {
        [Op.gt]: new Date()
      }
    }
  });

  if (!session) {
    throw new Error("Invalid refresh token");
  }

  return sequelize.transaction(async (transaction: Transaction) => {
    session.IsRevoked = true;
    session.RevokedAt = new Date();
    session.RevokedReason = "TOKEN_ROTATION";
    await session.save({ transaction });

    const nextRefreshToken = createRefreshToken();
    const newSession = await createSession(session.UserId, nextRefreshToken, requestInfo, transaction);

    session.ReplacedBySessionId = newSession.Id;
    await session.save({ transaction });

    await recordAudit({
      actorUserId: session.UserId,
      action: "AUTH_REFRESH_TOKEN_ROTATION",
      module: "AUTH",
      entityName: "UserSession",
      entityId: session.Id,
      status: "SUCCESS",
      newData: {
        newSessionId: newSession.Id
      },
      requestInfo
    });

    return {
      refreshToken: nextRefreshToken,
      session: newSession
    };
  });
};

export const localLogin = async (
  usernameOrEmail: string,
  password: string,
  requestInfo: RequestInfo,
  options?: {
    connection?: string;
    domain?: string | null;
    allowEmailOnlyNoPassword?: boolean;
  }
): Promise<{
  user: Record<string, unknown>;
  roles: Array<Record<string, unknown>>;
  permissions: Array<Record<string, unknown>>;
  sessionId: string;
  refreshToken: string;
}> => {
  const lowerIdentifier = usernameOrEmail.trim().toLowerCase();
  const identifierVariants = Array.from(
    new Set(
      [
        lowerIdentifier,
        lowerIdentifier.includes("\\") ? lowerIdentifier.split("\\").pop() || "" : "",
        lowerIdentifier.includes("@") ? lowerIdentifier.split("@")[0] : ""
      ].filter(Boolean)
    )
  );
  const requestedConnection = String(options?.connection || "LOCAL").toUpperCase();
  const requestedDomain = options?.domain?.trim() || null;
  const allowEmailOnlyNoPassword = Boolean(options?.allowEmailOnlyNoPassword);

  if (requestedConnection !== "AD") {
    throw new Error("Only Local Active Directory login is allowed");
  }

  if (requestedConnection === "AD") {
    const isEmailIdentifier = lowerIdentifier.includes("@");

    if (!allowEmailOnlyNoPassword) {
      await verifyAdPassword(lowerIdentifier, password, requestedDomain);
    } else if (!isEmailIdentifier) {
      throw new Error("Email format is required for temporary password bypass login");
    }

    const identifierConditions = allowEmailOnlyNoPassword
      ? [{ Email: lowerIdentifier }, { UserPrincipalName: lowerIdentifier }]
      : identifierVariants.flatMap((value) => [
          { Username: value },
          { Email: value },
          { SamAccountName: value },
          { UserPrincipalName: value }
        ]);

    const userWhere: Record<string, unknown> = {
      AuthProvider: {
        [Op.in]: ["AD", "LDAP"]
      },
      [Op.or]: identifierConditions
    };

    if (requestedDomain) {
      userWhere.DomainName = requestedDomain;
    }

    let adUser = await User.findOne({ where: userWhere });

    if (!adUser && requestedDomain) {
      // Fallback for legacy rows where DomainName is null or stored differently.
      const fallbackWhere: Record<string, unknown> = {
        AuthProvider: {
          [Op.in]: ["AD", "LDAP"]
        },
        [Op.or]: identifierConditions
      };

      adUser = await User.findOne({ where: fallbackWhere });
      if (adUser) {
        console.warn("AD login matched without strict domain filter", {
          requestedDomain,
          resolvedDomain: adUser.DomainName,
          identifier: lowerIdentifier
        });
      }
    }

    if (!adUser) {
      await recordLoginAttempt({
        username: lowerIdentifier,
        email: lowerIdentifier,
        authProvider: "AD",
        isSuccessful: false,
        failureReason: "INVALID_CREDENTIALS",
        requestInfo
      });
      throw new Error("Invalid username or password");
    }

    ensureUserCanLogin(adUser);

    adUser.FailedLoginCount = 0;
    adUser.IsLocked = false;
    adUser.LockoutUntil = null;
    adUser.LastLoginAt = new Date();
    await adUser.save();

    return sequelize.transaction(async (transaction: Transaction) => {
      const refreshToken = createRefreshToken();
      const session = await createSession(adUser.Id, refreshToken, requestInfo, transaction);

      const roles = await getUserRoles(adUser.Id);
      const permissions = await getUserPermissions(adUser.Id);

      await recordLoginAttempt({
        userId: adUser.Id,
        username: adUser.Username,
        email: adUser.Email,
        authProvider: adUser.AuthProvider,
        isSuccessful: true,
        requestInfo
      });

      await recordAudit({
        actorUserId: adUser.Id,
        action: "AUTH_AD_LOGIN",
        module: "AUTH",
        entityName: "User",
        entityId: String(adUser.Id),
        status: "SUCCESS",
        newData: {
          loginMode: allowEmailOnlyNoPassword ? "EMAIL_ONLY_TEMP_BYPASS" : "PASSWORD"
        },
        requestInfo
      });

      return {
        user: sanitizeUser(adUser),
        roles: mapRoleDto(roles),
        permissions: mapPermissionDto(permissions),
        sessionId: session.Id,
        refreshToken
      };
    });
  }

  const localLoginEnabled = await getBooleanPolicy("LOCAL_LOGIN_ENABLED", true);
  if (!localLoginEnabled) {
    throw new Error("Local login is disabled by policy");
  }

  const maxFailedAttempts = await getNumberPolicy("MAX_FAILED_LOGIN_ATTEMPTS", 5);
  const lockoutMinutes = await getNumberPolicy("LOCKOUT_MINUTES", 15);

  const user = await User.findOne({
    where: {
      AuthProvider: "LOCAL",
      [Op.or]: [{ Username: lowerIdentifier }, { Email: lowerIdentifier }]
    }
  });

  if (!user) {
    await recordLoginAttempt({
      username: lowerIdentifier,
      email: lowerIdentifier,
      authProvider: "LOCAL",
      isSuccessful: false,
      failureReason: "INVALID_CREDENTIALS",
      requestInfo
    });
    throw new Error("Invalid username or password");
  }

  ensureUserCanLogin(user);

  if (!user.PasswordHash) {
    throw new Error("LOCAL user has no password hash");
  }

  const matches = await bcrypt.compare(password, user.PasswordHash);
  if (!matches) {
    user.FailedLoginCount = (user.FailedLoginCount || 0) + 1;

    if (user.FailedLoginCount >= maxFailedAttempts) {
      user.IsLocked = true;
      user.LockoutUntil = new Date(Date.now() + lockoutMinutes * 60 * 1000);
    }

    await user.save();
    await recordLoginAttempt({
      userId: user.Id,
      username: user.Username,
      email: user.Email,
      authProvider: "LOCAL",
      isSuccessful: false,
      failureReason: "INVALID_CREDENTIALS",
      requestInfo
    });
    throw new Error("Invalid username or password");
  }

  user.FailedLoginCount = 0;
  user.IsLocked = false;
  user.LockoutUntil = null;
  user.LastLoginAt = new Date();
  await user.save();

  return sequelize.transaction(async (transaction: Transaction) => {
    const refreshToken = createRefreshToken();
    const session = await createSession(user.Id, refreshToken, requestInfo, transaction);

    const roles = await getUserRoles(user.Id);
    const permissions = await getUserPermissions(user.Id);

    await recordLoginAttempt({
      userId: user.Id,
      username: user.Username,
      email: user.Email,
      authProvider: "LOCAL",
      isSuccessful: true,
      requestInfo
    });

    await recordAudit({
      actorUserId: user.Id,
      action: "AUTH_LOCAL_LOGIN",
      module: "AUTH",
      entityName: "User",
      entityId: String(user.Id),
      status: "SUCCESS",
      requestInfo
    });

    return {
      user: sanitizeUser(user),
      roles: mapRoleDto(roles),
      permissions: mapPermissionDto(permissions),
      sessionId: session.Id,
      refreshToken
    };
  });
};

export const extractRequestInfo = (req: {
  ip?: string;
  headers?: Record<string, string | string[] | undefined>;
}): RequestInfo => ({
  ipAddress: req.ip || null,
  userAgent: typeof req.headers?.["user-agent"] === "string" ? req.headers["user-agent"] : null,
  requestId: typeof req.headers?.["x-request-id"] === "string" ? req.headers["x-request-id"] : null
});
