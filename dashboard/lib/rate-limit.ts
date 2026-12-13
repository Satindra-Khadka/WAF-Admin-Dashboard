type Entry = { count: number; windowStart: number };

// Stored on globalThis so dev-mode hot reloads don't reset it
const g = globalThis as unknown as { loginAttempts?: Map<string, Entry> };
const attempts = (g.loginAttempts ??= new Map<string, Entry>());

export const MAX_ATTEMPTS = 5;
export const WINDOW_MS = 15 * 60 * 1000;

export function checkLimit(key: string) {
  const e = attempts.get(key);
  if (!e) return { limited: false as const };

  const age = Date.now() - e.windowStart;
  if (age > WINDOW_MS) {
    attempts.delete(key);
    return { limited: false as const };
  }
  if (e.count >= MAX_ATTEMPTS) {
    return { limited: true as const, retryAfterMin: Math.ceil((WINDOW_MS - age) / 60000) };
  }
  return { limited: false as const };
}

export function recordFailure(key: string) {
  const now = Date.now();

  if (attempts.size > 5000) {
    for (const [k, v] of attempts) if (now - v.windowStart > WINDOW_MS) attempts.delete(k);
  }

  const e = attempts.get(key);
  if (!e || now - e.windowStart > WINDOW_MS) attempts.set(key, { count: 1, windowStart: now });
  else e.count += 1;

}

export function clearFailures(key: string) {
  attempts.delete(key);
}