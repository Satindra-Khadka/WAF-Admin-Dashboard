"use server";

import bcrypt from "bcryptjs";
import { audit, getLockout } from "@/lib/audit";
import { pool } from "@/lib/db";
import { createSession, getSession } from "@/lib/session";

export type PwState = { error?: string; ok?: boolean } | undefined;

export async function changePassword(_prev: PwState, formData: FormData): Promise<PwState> {
  const session = await getSession();
  if (!session) return { error: "Not signed in" };

  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  // bcrypt only uses the first 72 bytes, so longer passwords would be silently cut
  if (next.length < 12 || new TextEncoder().encode(next).length > 72) {
    return { error: "New password must be at least 12 characters and at most 72 bytes" };
  }
  if (next !== confirm) return { error: "New passwords do not match" };
  if (next === current) return { error: "New password must be different" };

  // A stolen session must not be usable to guess the current password
  const key = session.username.toLowerCase();
  const lock = await getLockout(key);
  if (lock.locked) {
    return { error: `Too many failed attempts. Try again in ${lock.retryAfterMin} min.` };
  }

  const { rows } = await pool.query(
    "SELECT password_hash FROM admin_users WHERE username = $1",
    [session.username]
  );
  const ok = rows[0] && (await bcrypt.compare(current, rows[0].password_hash));
  if (!ok) {
    await audit("login_failed", key, "password change: wrong current password");
    return { error: "Current password is incorrect" };
  }

  const hash = await bcrypt.hash(next, 12);
  await pool.query(
    "UPDATE admin_users SET password_hash = $2, password_changed_at = now() WHERE username = $1",
    [session.username, hash]
  );
  await audit("password_changed", key);

  // Every older session is now invalid; give this browser a fresh one
  await createSession(session.username);
  return { ok: true };
}