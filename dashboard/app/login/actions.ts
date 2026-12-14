"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { audit, getLockout } from "@/lib/audit";
import { pool } from "@/lib/db";
import { createSession, destroySession, getSession } from "@/lib/session";

export type LoginState = { error?: string; username?: string } | undefined;

// Compared against when the username doesn't exist, so the response time
// doesn't reveal which usernames are real.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!username || username.length > 100 || password.length > 200) {
    return { error: "Invalid username or password" };
  }

  const key = username.toLowerCase();
  const lock = await getLockout(key);
  if (lock.locked) {
    return {
      error: `Too many failed attempts. Try again in ${lock.retryAfterMin} min.`,
      username,
    };
  }

  const { rows } = await pool.query(
    "SELECT username, password_hash FROM admin_users WHERE username = $1",
    [username]
  );
  const ok = await bcrypt.compare(password, rows[0]?.password_hash ?? DUMMY_HASH);

  if (!rows[0] || !ok) {
    await audit("login_failed", key);
    return { error: "Invalid username or password", username };
  }

  await audit("login_success", key);
  await createSession(rows[0].username);
  redirect("/");
}

export async function logout() {
  const session = await getSession();
  if (session) await audit("logout", session.username.toLowerCase());
  await destroySession();
  redirect("/login");
}