import "server-only";
import { createHmac, createPublicKey, randomBytes, timingSafeEqual, verify as verifySignature } from "node:crypto";
import { emailAllowed } from "./allowlist";
import { sql } from "./db";

export { emailAllowed };

export const SESSION_COOKIE = "tsc_google_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

const GOOGLE_ISSUERS = new Set(["accounts.google.com", "https://accounts.google.com"]);
const JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const JWKS_REFETCH_MS = 60_000;
const CLOCK_SKEW_SECONDS = 60;

type GoogleJwk = { kid?: string; kty?: string; n?: string; e?: string; alg?: string; use?: string };
type SessionPayload = { sub: string; email: string; name: string; exp: number; local?: boolean };

export type GoogleAccount = { sub: string; email: string; name: string };

let jwksCache: { keys: GoogleJwk[]; fetchedAt: number } | null = null;
let secretCache: string | null = null;

export function googleClientId(): string {
  return process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
}

export function googleConfigured(): boolean {
  return googleClientId() !== "";
}

export function publishedApp(): boolean {
  return (process.env.CURSOR_APP_ID?.trim() ?? "") !== "" || (process.env.VERCEL?.trim() ?? "") !== "";
}

export function localDevAllowed(): boolean {
  return !publishedApp() && !googleConfigured() && process.env.NODE_ENV !== "production";
}

export async function verifyGoogleCredential(credential: string): Promise<GoogleAccount> {
  const clientId = googleClientId();
  if (!clientId) throw new AuthError("Google sign-in is not configured yet.", 503);
  const parts = credential.split(".");
  if (parts.length !== 3) throw new AuthError("Google sign-in could not be verified.", 401);
  const header = decodeJson(parts[0]) as { alg?: string; kid?: string };
  const payload = decodeJson(parts[1]) as {
    iss?: string;
    aud?: string | string[];
    exp?: number;
    nbf?: number;
    email?: string;
    email_verified?: boolean | string;
    name?: string;
    sub?: string;
  };
  if (header.alg !== "RS256" || !header.kid) throw new AuthError("Google sign-in could not be verified.", 401);
  const jwk = await googleKey(header.kid);
  const key = createPublicKey({ key: jwk, format: "jwk" });
  const signed = Buffer.from(`${parts[0]}.${parts[1]}`);
  const signature = Buffer.from(parts[2], "base64url");
  if (!verifySignature("RSA-SHA256", signed, key, signature)) {
    throw new AuthError("Google sign-in could not be verified.", 401);
  }
  const audience = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  const verified = payload.email_verified === true || payload.email_verified === "true";
  if (!payload.iss || !GOOGLE_ISSUERS.has(payload.iss) || !audience.includes(clientId)) {
    throw new AuthError("Google sign-in could not be verified.", 401);
  }
  const now = Date.now() / 1000;
  if (!payload.exp || payload.exp + CLOCK_SKEW_SECONDS <= now) throw new AuthError("Google sign-in expired. Try again.", 401);
  if (typeof payload.nbf === "number" && payload.nbf - CLOCK_SKEW_SECONDS > now) {
    throw new AuthError("Google sign-in could not be verified.", 401);
  }
  if (!payload.sub || !payload.email || !verified) throw new AuthError("Google sign-in could not be verified.", 401);
  return {
    sub: `google:${payload.sub}`,
    email: payload.email.trim(),
    name: payload.name?.trim() || payload.email.trim(),
  };
}

export async function createSessionCookie(account: GoogleAccount, request: Request, local = false): Promise<string> {
  const payload: SessionPayload = {
    sub: account.sub,
    email: account.email,
    name: account.name,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE,
    local: local || undefined,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = await sign(body);
  return cookieHeader(`${body}.${signature}`, request, SESSION_MAX_AGE);
}

export function clearSessionCookie(request: Request): string {
  return cookieHeader("", request, 0);
}

export async function readSession(request: Request | Headers): Promise<GoogleAccount | null> {
  const headers = request instanceof Headers ? request : request.headers;
  const token = cookieValue(headers, SESSION_COOKIE);
  if (!token) return null;
  const split = token.lastIndexOf(".");
  if (split <= 0) return null;
  const body = token.slice(0, split);
  const signature = token.slice(split + 1);
  const expected = await sign(body);
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  let payload: SessionPayload;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
  } catch {
    return null;
  }
  if (!payload.sub || !payload.email || !payload.name || !payload.exp || payload.exp * 1000 <= Date.now()) return null;
  if (payload.local) {
    if (!localDevAllowed()) return null;
    return { sub: payload.sub, email: payload.email, name: payload.name };
  }
  if (!emailAllowed(payload.email)) return null;
  return { sub: payload.sub, email: payload.email, name: payload.name };
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function googleKey(kid: string): Promise<GoogleJwk> {
  let key = findGoogleKey(kid);
  const stale = !jwksCache || Date.now() - jwksCache.fetchedAt >= 60 * 60 * 1000;
  const canRefetch = !jwksCache || Date.now() - jwksCache.fetchedAt >= JWKS_REFETCH_MS;
  if (stale || (!key && canRefetch)) {
    await refreshGoogleKeys();
    key = findGoogleKey(kid);
  }
  if (!key) throw new AuthError("Google sign-in could not be verified.", 401);
  return key;
}

function findGoogleKey(kid: string): GoogleJwk | undefined {
  return jwksCache?.keys.find((item) => item.kid === kid && item.kty === "RSA");
}

async function refreshGoogleKeys(): Promise<void> {
  const response = await fetch(JWKS_URL, { cache: "no-store" });
  if (!response.ok) throw new AuthError("Google sign-in could not be verified.", 503);
  const body = (await response.json()) as { keys?: GoogleJwk[] };
  jwksCache = { keys: body.keys ?? [], fetchedAt: Date.now() };
}

async function sign(body: string): Promise<string> {
  return createHmac("sha256", await sessionSecret()).update(body).digest("base64url");
}

async function sessionSecret(): Promise<string> {
  if (secretCache) return secretCache;
  const existing = await sql<{ value: string }>("select value from public.app_secrets where name = $1", ["session"]);
  if (existing[0]?.value) {
    secretCache = existing[0].value;
    return secretCache;
  }
  const created = randomBytes(32).toString("hex");
  await sql("insert into public.app_secrets (name, value) values ($1, $2) on conflict (name) do nothing", ["session", created]);
  const stored = await sql<{ value: string }>("select value from public.app_secrets where name = $1", ["session"]);
  secretCache = stored[0]?.value || created;
  return secretCache;
}

function cookieHeader(value: string, request: Request, maxAge: number): string {
  const secure = publishedApp() || requestIsHttps(request) ? "; Secure" : "";
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function requestIsHttps(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0]?.trim() === "https";
  return new URL(request.url).protocol === "https:";
}

function cookieValue(headers: Headers, name: string): string | null {
  const raw = headers.get("cookie");
  if (!raw) return null;
  for (const part of raw.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return null;
}

function decodeJson(part: string): unknown {
  try {
    return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as unknown;
  } catch {
    throw new AuthError("Google sign-in could not be verified.", 401);
  }
}
