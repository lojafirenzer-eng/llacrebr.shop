import {
  hashPasswordEdge,
  hmacSha256Hex,
  randomHex,
  readEnv,
  timingSafeEqualStrings,
} from "./edge-crypto";
import { getAdminAuthRecord, setAdminAuthRecord } from "./store";

const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const activeSessions = new Map<string, { expiresAt: number }>();
const revokedStatelessTokens = new Set<string>();

export type AdminAuthMode = "env_configured" | "setup_required" | "password_configured";

function getConfiguredAdminPassword(): string {
  const primary = readEnv("ADMIN_PASSWORD")?.trim();
  if (primary && primary.length >= 6) return primary;
  const fallback = readEnv("RECOVERY_ADMIN_PASSCODE")?.trim();
  if (fallback && fallback.length >= 6) return fallback;
  return "";
}

function getStatelessSigningKey(): string {
  const envPass = getConfiguredAdminPassword();
  if (!envPass) return "";
  const extraSecret = readEnv("RECOVERY_TOKEN_SECRET")?.trim() || "";
  return `lacre-admin-session-v1:${envPass}:${extraSecret}`;
}

export function getAdminAuthMode(): AdminAuthMode {
  if (getConfiguredAdminPassword()) return "env_configured";
  return getAdminAuthRecord() ? "password_configured" : "setup_required";
}

function hashPassword(password: string, salt: string): string {
  return hashPasswordEdge(password, salt);
}

function safeEqualStrings(a: string, b: string): boolean {
  return timingSafeEqualStrings(a, b);
}

export function claimInitialAdminPassword(
  password: string,
): { ok: true; token: string; expiresAt: number } | { ok: false; status: number; error: string } {
  const mode = getAdminAuthMode();
  if (mode !== "setup_required") {
    return { ok: false, status: 409, error: "A senha de administrador já foi configurada." };
  }
  const trimmed = password.trim();
  if (trimmed.length < 8 || trimmed.length > 128) {
    return { ok: false, status: 400, error: "Escolha uma senha com 8 a 128 caracteres." };
  }
  const salt = randomHex(16);
  const passwordHash = hashPassword(trimmed, salt);
  setAdminAuthRecord({ passwordHash, salt, claimedAt: Date.now() });
  const session = issueAdminSession();
  return { ok: true, ...session };
}

export function verifyAdminPassword(
  password: string,
): { ok: true; token: string; expiresAt: number } | { ok: false; status: number; error: string } {
  const mode = getAdminAuthMode();
  if (mode === "setup_required") {
    return { ok: false, status: 409, error: "Configure a senha de administrador antes de entrar." };
  }

  const trimmed = password.trim();
  if (!trimmed) {
    return { ok: false, status: 401, error: "Senha inválida." };
  }

  if (mode === "env_configured") {
    const envPass = getConfiguredAdminPassword();
    if (!safeEqualStrings(trimmed, envPass)) {
      return { ok: false, status: 401, error: "Senha de administrador incorreta." };
    }
    return { ok: true, ...issueAdminSession() };
  }

  const stored = getAdminAuthRecord();
  if (!stored) {
    return { ok: false, status: 409, error: "Configure a senha de administrador antes de entrar." };
  }
  const computed = hashPassword(trimmed, stored.salt);
  if (!safeEqualStrings(computed, stored.passwordHash)) {
    return { ok: false, status: 401, error: "Senha de administrador incorreta." };
  }
  return { ok: true, ...issueAdminSession() };
}

function issueAdminSession(): { token: string; expiresAt: number } {
  pruneExpiredSessions();
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const signingKey = getStatelessSigningKey();
  if (signingKey) {
    const expHex = expiresAt.toString(16);
    const nonce = randomHex(8);
    const payload = `v1.${expHex}.${nonce}`;
    const sig = hmacSha256Hex(signingKey, payload);
    const token = `${payload}.${sig}`;
    activeSessions.set(token, { expiresAt });
    return { token, expiresAt };
  }
  const token = randomHex(32);
  activeSessions.set(token, { expiresAt });
  return { token, expiresAt };
}

function verifyStatelessToken(token: string, now = Date.now()): boolean {
  if (revokedStatelessTokens.has(token)) return false;
  const signingKey = getStatelessSigningKey();
  if (!signingKey) return false;
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== "v1") return false;
  const [, expHex, nonce, sig] = parts;
  if (!expHex || !nonce || !sig) return false;
  if (!/^[0-9a-f]{8,16}$/i.test(expHex) || !/^[0-9a-f]{16}$/i.test(nonce) || !/^[0-9a-f]{64}$/i.test(sig)) {
    return false;
  }
  const expiresAt = Number.parseInt(expHex, 16);
  if (!Number.isFinite(expiresAt) || expiresAt <= now) return false;
  const expectedSig = hmacSha256Hex(signingKey, `v1.${expHex}.${nonce}`);
  return timingSafeEqualStrings(sig, expectedSig);
}

function pruneExpiredSessions(): void {
  const now = Date.now();
  for (const [token, session] of activeSessions.entries()) {
    if (session.expiresAt <= now) {
      activeSessions.delete(token);
    }
  }
}

export function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") || "";
  const match = /^Bearer\s+([A-Za-z0-9._-]{32,160})$/.exec(header.trim());
  return match?.[1] ?? null;
}

export function verifyAdminRequest(request: Request): boolean {
  const token = extractBearerToken(request);
  if (!token) return false;
  if (revokedStatelessTokens.has(token)) return false;
  const session = activeSessions.get(token);
  if (session) {
    if (session.expiresAt <= Date.now()) {
      activeSessions.delete(token);
      return false;
    }
    return true;
  }
  return verifyStatelessToken(token);
}

export function revokeAdminSession(request: Request): void {
  const token = extractBearerToken(request);
  if (!token) return;
  activeSessions.delete(token);
  if (token.startsWith("v1.")) {
    revokedStatelessTokens.add(token);
    if (revokedStatelessTokens.size > 500) {
      const oldest = revokedStatelessTokens.values().next().value;
      if (oldest) revokedStatelessTokens.delete(oldest);
    }
  }
}

export function clearAdminSessionsForTests(): void {
  activeSessions.clear();
  revokedStatelessTokens.clear();
}
