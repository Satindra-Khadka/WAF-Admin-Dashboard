import { pool } from "@/lib/db";

export type AuditAction =
  | "login_success" | "login_failed" | "logout" | "password_changed" | "export";

export const LOCK_MAX = 5;
export const LOCK_WINDOW_MIN = 15;

export async function audit(action: AuditAction, username: string | null, detail?: string) {
  try {
    await pool.query(
      "INSERT INTO audit_log (username, action, detail) VALUES ($1, $2, $3)",
      [username?.slice(0, 100) ?? null, action, detail?.slice(0, 500) ?? null]
    );
  } catch (err) {
    // A logging failure must not break the request itself
    console.error("audit log write failed", err);
  }
}

// Failures within the window, counted since the last successful login
export async function getLockout(usernameLower: string) {
  const { rows } = await pool.query(
    `SELECT count(*)::int AS failures, min(created_at) AS first_failure
     FROM audit_log
     WHERE lower(username) = $1
       AND action = 'login_failed'
       AND created_at > now() - $2::interval
       AND created_at > coalesce(
             (SELECT max(created_at) FROM audit_log
              WHERE lower(username) = $1 AND action = 'login_success'),
             '-infinity')`,
    [usernameLower, `${LOCK_WINDOW_MIN} minutes`]
  );
  const { failures, first_failure } = rows[0] as {
    failures: number;
    first_failure: Date | null;
  };
  if (failures < LOCK_MAX || !first_failure) return { locked: false as const };

  const retryAfterMin = Math.max(
    1,
    Math.ceil((first_failure.getTime() + LOCK_WINDOW_MIN * 60000 - Date.now()) / 60000)
  );
  return { locked: true as const, retryAfterMin };
}

export async function getAuditLog(limit = 100) {
  const { rows } = await pool.query(
    `SELECT id, created_at, username, action, detail
     FROM audit_log ORDER BY created_at DESC, id DESC LIMIT $1`,
    [limit]
  );
  return rows as {
    id: number; created_at: Date; username: string | null;
    action: string; detail: string | null;
  }[];
}