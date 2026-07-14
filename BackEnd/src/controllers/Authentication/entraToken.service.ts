import jwt, { JwtHeader, JwtPayload } from "jsonwebtoken";
import jwksClient from "jwks-rsa";

export interface EntraClaims {
  oid: string;
  sub?: string;
  tid: string;
  preferred_username?: string;
  upn?: string;
  email?: string;
  name?: string;
  groups: string[];
  roles: string[];
  aud: string;
  iss: string;
  exp: number;
  nbf?: number;
  [key: string]: unknown;
}

const requiredEnv = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

const ENTRA_TENANT_ID = () => requiredEnv("ENTRA_TENANT_ID");
const ENTRA_CLIENT_ID = () => requiredEnv("ENTRA_CLIENT_ID");
const ENTRA_API_AUDIENCE = () => process.env.ENTRA_API_AUDIENCE || ENTRA_CLIENT_ID();
const ENTRA_ISSUER = () => requiredEnv("ENTRA_ISSUER");
const ENTRA_JWKS_URI = () => requiredEnv("ENTRA_JWKS_URI");

let client: ReturnType<typeof jwksClient> | null = null;

const getJwksClient = (): ReturnType<typeof jwksClient> => {
  if (client) {
    return client;
  }

  client = jwksClient({
    jwksUri: ENTRA_JWKS_URI(),
    cache: true,
    cacheMaxAge: 10 * 60 * 1000,
    rateLimit: true,
    jwksRequestsPerMinute: 10
  });

  return client;
};

const getSigningKey = async (kid: string): Promise<string> => {
  const key = await getJwksClient().getSigningKey(kid);
  return key.getPublicKey();
};

const parseTokenPayload = (token: string): { header: JwtHeader; payload: JwtPayload } => {
  const decoded = jwt.decode(token, { complete: true });
  if (!decoded || typeof decoded === "string") {
    throw new Error("Invalid token format");
  }

  return {
    header: decoded.header as JwtHeader,
    payload: decoded.payload as JwtPayload
  };
};

const hasGroupOverage = (payload: JwtPayload): boolean => {
  const claimNames = payload._claim_names as Record<string, string> | undefined;
  const hasGroupsOverageByClaimNames = claimNames?.groups === "src1";
  const hasGroupsOverageByIndicator =
    typeof payload.hasgroups === "boolean" ? payload.hasgroups : false;

  return Boolean(hasGroupsOverageByClaimNames || hasGroupsOverageByIndicator);
};

export const verifyEntraAccessToken = async (token: string): Promise<EntraClaims> => {
  if (!token) {
    throw new Error("Access token is required");
  }

  const { header } = parseTokenPayload(token);
  if (!header.kid) {
    throw new Error("Token header is missing kid");
  }

  const key = await getSigningKey(header.kid);

  const issuer = ENTRA_ISSUER().replace("{TENANT_ID}", ENTRA_TENANT_ID());
  const tenantId = ENTRA_TENANT_ID();
  const verified = jwt.verify(token, key, {
    algorithms: ["RS256"],
    issuer,
    audience: ENTRA_API_AUDIENCE()
  }) as JwtPayload;

  const tokenAudience = String(verified.aud || "");
  if (tokenAudience !== ENTRA_API_AUDIENCE() && tokenAudience !== ENTRA_CLIENT_ID()) {
    throw new Error("Token audience validation failed");
  }

  const tokenTid = String(verified.tid || "");
  if (!tokenTid || tokenTid !== tenantId) {
    throw new Error("Token tenant validation failed");
  }

  const oid = String(verified.oid || "");
  if (!oid) {
    throw new Error("Token does not contain oid claim");
  }

  return {
    oid,
    sub: verified.sub,
    tid: tokenTid,
    preferred_username: verified.preferred_username as string | undefined,
    upn: verified.upn as string | undefined,
    email: (verified.email as string | undefined) || (verified.preferred_username as string | undefined),
    name: verified.name as string | undefined,
    groups: Array.isArray(verified.groups)
      ? (verified.groups.filter((value): value is string => typeof value === "string") as string[])
      : [],
    roles: Array.isArray(verified.roles)
      ? (verified.roles.filter((value): value is string => typeof value === "string") as string[])
      : [],
    aud: String(verified.aud || ""),
    iss: String(verified.iss || ""),
    exp: Number(verified.exp || 0),
    nbf: verified.nbf ? Number(verified.nbf) : undefined,
    hasGroupOverage: hasGroupOverage(verified),
    _claim_names: verified._claim_names,
    _claim_sources: verified._claim_sources
  };
};
