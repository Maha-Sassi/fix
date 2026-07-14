import axios from "axios";
import { type PropsWithChildren, useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSnackbar } from "notistack";
import { authApi } from "../api/auth.api";
import { configureHttpClient } from "../api/httpClient";
import { AuthContext } from "./useAuth";
import type { AuthResult, CredentialLoginPayload, LoginMode } from "./auth.types";
import type { User } from "../types/user.types";
import { clearAuthState, readAuthState, writeAuthState } from "../utils/storage";

type ErrorPayload = {
  message?: string;
  error?: string;
  nativeError?: string;
  details?: unknown;
};

const getNativeErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    const payload = error.response?.data as ErrorPayload | undefined;
    return (
      payload?.nativeError ||
      payload?.error ||
      payload?.message ||
      error.message ||
      "Connection failed"
    );
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Connection failed";
};

const logNativeError = (
  context: string,
  error: unknown,
  meta?: Record<string, unknown>
): void => {
  if (axios.isAxiosError(error)) {
    console.error(`[Auth:${context}]`, {
      message: error.message,
      code: error.code,
      status: error.response?.status,
      method: error.config?.method,
      url: error.config?.url,
      response: error.response?.data,
      stack: error.stack,
      ...meta
    });
    return;
  }

  console.error(`[Auth:${context}]`, {
    error,
    ...(meta || {})
  });
};

const shouldNotifyInCatch = (error: unknown): boolean => !axios.isAxiosError(error);

type BackendAuthUserRecord = Record<string, unknown>;

type BackendAuthResultRecord = {
  user?: BackendAuthUserRecord;
  roles?: unknown;
  permissions?: unknown;
  sessionId?: unknown;
  sessionID?: unknown;
  refreshToken?: unknown;
};

type BackendProfileRecord = {
  user?: BackendAuthUserRecord;
  roles?: unknown;
  permissions?: unknown;
};

const normalizeUser = (user: Record<string, unknown>): User => ({
  id: String(user.Id ?? user.id ?? ""),
  username: String(user.Username ?? user.username ?? ""),
  displayName: String(user.DisplayName ?? user.displayName ?? user.Username ?? user.username ?? "User"),
  email: String(user.Email ?? user.email ?? ""),
  userPrincipalName: (user.UserPrincipalName ?? user.userPrincipalName ?? undefined) as string | undefined,
  authProvider: String(user.AuthProvider ?? user.authProvider ?? "LOCAL") as User["authProvider"],
  isActive: Boolean(user.IsActive ?? user.isActive ?? true),
  isLocked: Boolean(user.IsLocked ?? user.isLocked ?? false),
  lastLoginAt: (user.LastLoginAt ?? user.lastLoginAt ?? undefined) as string | undefined
});

const normalizeAuthResult = (result: BackendAuthResultRecord): AuthResult => ({
  user: normalizeUser(result.user ?? {}),
  roles: Array.isArray(result.roles) ? (result.roles as string[]) : [],
  permissions: Array.isArray(result.permissions) ? (result.permissions as string[]) : [],
  sessionId: String(result.sessionId ?? result.sessionID ?? ""),
  refreshToken: (result.refreshToken ?? undefined) as string | undefined
});

const applyResult = (
  result: AuthResult,
  setUser: (value: User | null) => void,
  setRoles: (value: string[]) => void,
  setPermissions: (value: string[]) => void,
  setSessionId: (value: string | null) => void,
  setRefreshToken: (value: string | null) => void,
  mode: LoginMode,
  setLoginMode: (value: LoginMode | null) => void
): void => {
  setUser(result.user);
  setRoles(result.roles);
  setPermissions(result.permissions);
  setSessionId(result.sessionId);
  setRefreshToken(result.refreshToken ?? null);
  setLoginMode(mode);
  writeAuthState({ sessionId: result.sessionId, loginMode: mode });
};

export const AuthProvider = ({ children }: PropsWithChildren) => {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();

  const persisted = readAuthState();
  const [isLoading, setIsLoading] = useState(Boolean(persisted.sessionId));
  const [user, setUser] = useState<User | null>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(persisted.sessionId ?? null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loginMode, setLoginMode] = useState<LoginMode | null>(persisted.loginMode ?? null);

  useEffect(() => {
    if (!sessionId || user) {
      return;
    }

    let cancelled = false;

    const rehydrateSession = async () => {
      setIsLoading(true);
      try {
        const profile = (await authApi.me()) as BackendProfileRecord;
        if (cancelled) {
          return;
        }

        setUser(normalizeUser(profile.user ?? {}));
        setRoles(Array.isArray(profile.roles) ? (profile.roles as string[]) : []);
        setPermissions(Array.isArray(profile.permissions) ? (profile.permissions as string[]) : []);
      } catch {
        if (cancelled) {
          return;
        }

        setUser(null);
        setRoles([]);
        setPermissions([]);
        setSessionId(null);
        setRefreshToken(null);
        setLoginMode(null);
        clearAuthState();
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void rehydrateSession();

    return () => {
      cancelled = true;
    };
  }, [sessionId, user]);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore backend logout failures during forced sign-out.
    }

    setUser(null);
    setRoles([]);
    setPermissions([]);
    setSessionId(null);
    setAccessToken(null);
    setRefreshToken(null);
    setLoginMode(null);
    clearAuthState();

    navigate("/login", { replace: true });
  }, [navigate]);

  const refresh = useCallback(async (): Promise<boolean> => {
    if (!refreshToken) return false;
    try {
      const refreshed = await authApi.refresh(refreshToken);
      applyResult(
        refreshed,
        setUser,
        setRoles,
        setPermissions,
        setSessionId,
        setRefreshToken,
        loginMode ?? "LOCAL",
        setLoginMode
      );
      return true;
    } catch {
      return false;
    }
  }, [loginMode, refreshToken]);

  const onUnauthorized = useCallback(() => {
    void logout();
  }, [logout]);

  configureHttpClient({
    getAccessToken: () => accessToken,
    getSessionId: () => sessionId,
    onRefresh: refresh,
    onUnauthorized,
    onError: (message) => enqueueSnackbar(message, { variant: "error" })
  });

  const loginWithCredentials = useCallback(
    async (payload: CredentialLoginPayload) => {
      setIsLoading(true);
      try {
        const result = normalizeAuthResult(await authApi.localLogin(payload) as unknown as BackendAuthResultRecord);
        const mappedMode: LoginMode = result.user.authProvider === "LOCAL" ? "LOCAL" : "AD";
        applyResult(
          result,
          setUser,
          setRoles,
          setPermissions,
          setSessionId,
          setRefreshToken,
          mappedMode,
          setLoginMode
        );
        navigate("/signing-in", { replace: true });
      } catch (error) {
        logNativeError("CREDENTIAL_LOGIN", error, {
          connection: payload.connection,
          username: payload.username,
          domain: payload.domain ?? null
        });
        if (shouldNotifyInCatch(error)) {
          enqueueSnackbar(getNativeErrorMessage(error), { variant: "error" });
        }
      } finally {
        setIsLoading(false);
      }
    },
    [enqueueSnackbar, navigate]
  );

  const loginLocal = useCallback(
    async (username: string, password: string) => {
      await loginWithCredentials({
        username,
        password,
        connection: "AD"
      });
    },
    [loginWithCredentials]
  );

  const hasPermission = useCallback(
    (permissionCode: string) => permissions.includes(permissionCode),
    [permissions]
  );

  const hasAnyPermission = useCallback(
    (codes: string[]) => codes.some((code) => permissions.includes(code)),
    [permissions]
  );

  const hasAllPermissions = useCallback(
    (codes: string[]) => codes.every((code) => permissions.includes(code)),
    [permissions]
  );

  const value = useMemo(
    () => ({
      isAuthenticated: Boolean(user && sessionId),
      isLoading,
      user,
      roles,
      permissions,
      sessionId,
      loginMode,
      loginWithCredentials,
      loginLocal,
      logout,
      refresh,
      hasPermission,
      hasAnyPermission,
      hasAllPermissions
    }),
    [
      hasAllPermissions,
      hasAnyPermission,
      hasPermission,
      isLoading,
      loginLocal,
      loginMode,
      loginWithCredentials,
      logout,
      permissions,
      refresh,
      roles,
      sessionId,
      user
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
