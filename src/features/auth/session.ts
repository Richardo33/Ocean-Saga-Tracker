import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getServerEnv } from "@/lib/env";

const COOKIE_NAME = "ocean_saga_admin";
const SESSION_TTL_SECONDS = 60 * 60 * 8;
type SessionPayload = { role: "admin"; expiresAt: number };

function sign(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value).digest("base64url");
}

function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

export async function createAdminSession(): Promise<void> {
  const { ADMIN_SESSION_SECRET } = getServerEnv();
  const payload: SessionPayload = {
    role: "admin",
    expiresAt: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const token = `${encodedPayload}.${sign(encodedPayload, ADMIN_SESSION_SECRET)}`;
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function destroyAdminSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function hasAdminSession(): Promise<boolean> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return false;

  try {
    const { ADMIN_SESSION_SECRET } = getServerEnv();
    const [encodedPayload, signature, extra] = token.split(".");
    if (!encodedPayload || !signature || extra) return false;
    if (!safeEqual(signature, sign(encodedPayload, ADMIN_SESSION_SECRET))) return false;

    const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8")) as SessionPayload;
    return payload.role === "admin" && Number.isInteger(payload.expiresAt) && payload.expiresAt > Date.now() / 1000;
  } catch {
    return false;
  }
}

export async function requireAdminSession(): Promise<void> {
  if (!(await hasAdminSession())) throw new Error("ADMIN_SESSION_REQUIRED");
}
