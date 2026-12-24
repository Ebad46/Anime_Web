import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const SESSION_COOKIE = "anime-vault-owner";
export const SESSION_MAX_AGE = 60 * 60 * 12;

const OWNER_ID = "L";
const OWNER_PASSWORD = "shinigami";

function sessionKey() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured");
  return key;
}

function signature(expiresAt: string) {
  return createHmac("sha256", sessionKey()).update(`anime-vault:${expiresAt}`).digest("base64url");
}

function matches(value: string, expected: string) {
  const actualBytes = Buffer.from(value);
  const expectedBytes = Buffer.from(expected);
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}

export function serverAuthConfigured() {
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL);
}

export function validOwnerCredentials(id: string, password: string) {
  const validId = matches(id, OWNER_ID);
  const validPassword = matches(password, OWNER_PASSWORD);
  return validId && validPassword;
}

export function createOwnerSession() {
  const expiresAt = String(Math.floor(Date.now() / 1000) + SESSION_MAX_AGE);
  return `${expiresAt}.${signature(expiresAt)}`;
}

export function hasOwnerSession(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return false;

  const [expiresAt, suppliedSignature] = token.split(".");
  if (!expiresAt || !/^\d+$/.test(expiresAt) || !suppliedSignature || !/^[A-Za-z0-9_-]{43}$/.test(suppliedSignature)) {
    return false;
  }

  const expected = Buffer.from(signature(expiresAt), "base64url");
  const actual = Buffer.from(suppliedSignature, "base64url");
  return actual.length === expected.length &&
    timingSafeEqual(actual, expected) &&
    Number(expiresAt) > Math.floor(Date.now() / 1000);
}
