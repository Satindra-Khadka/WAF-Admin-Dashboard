import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { pool } from "@/lib/db";

const secret = process.env.SESSION_SECRET;
if (!secret || secret.length < 32) {
  throw new Error("SESSION_SECRET must be set to a random string of 32+ characters");
}
const key = new TextEncoder().encode(secret);

export const SESSION_COOKIE = "waf_session";
const MAX_AGE = 60 * 60 * 8; // 8 hours

export async function createSession(username: string) {
  const token = await new SignJWT({ sub: username })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(key);

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function getSession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    if (typeof payload.sub !== "string" || typeof payload.iat !== "number") return null;

    // The account must still exist, and the session must be newer than the last password change
    const { rows } = await pool.query(
      "SELECT password_changed_at FROM admin_users WHERE username = $1",
      [payload.sub]
    );
    if (!rows[0]) return null;
    if (payload.iat < Math.floor(rows[0].password_changed_at.getTime() / 1000)) return null;

    return { username: payload.sub };
  } catch {
    return null; // any error means "not signed in"
  }
}

export async function destroySession() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function requireAdmin() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}