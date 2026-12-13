"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { pool } from "@/lib/db";
import { createSession, destroySession } from "@/lib/session";

export type LoginState = { error?: string } | undefined;

// Compared against when the username doesn't exist, so the response time
// doesn't reveal which usernames are real.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!username || username.length > 100 || password.length > 200) {
    return { error: "Invalid username or password" };
  }

  const { rows } = await pool.query(
    "SELECT password_hash FROM admin_users WHERE username = $1",
    [username]
  );
  const ok = await bcrypt.compare(password, rows[0]?.password_hash ?? DUMMY_HASH);

  if (!rows[0] || !ok) return { error: "Invalid username or password" };

  await createSession(username);
  redirect("/");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}