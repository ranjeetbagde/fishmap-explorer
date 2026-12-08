// DB-backed rate limiting (login brute-force protection).
// Stored in the `rate_limits` table so limits survive restarts.
// One key = one counter (e.g. `login:account:<email>`, `login:ip:<ip>`).

import { query } from "./db";

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

// Count one attempt against `key`. Returns allowed=false once the key has
// used more than `maxAttempts` inside `windowMs`; then the key stays locked
// for `lockoutMs`. Callers reset the key with resetRateLimit() on success.
export async function consumeRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number,
  lockoutMs: number
): Promise<RateLimitResult> {
  const now = new Date();
  const windowStart = new Date(now.getTime() - windowMs);

  const found = await query<{ attempts: number; window_start: string; locked_until: string | null }>(
    "SELECT attempts, window_start, locked_until FROM rate_limits WHERE key = $1",
    [key]
  );

  if (found.rows.length === 0) {
    await query(
      "INSERT INTO rate_limits (key, attempts, window_start) VALUES ($1, 1, NOW())",
      [key]
    );
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const row = found.rows[0];

  if (row.locked_until && new Date(row.locked_until) > now) {
    const retryAfterSeconds = Math.ceil(
      (new Date(row.locked_until).getTime() - now.getTime()) / 1000
    );
    return { allowed: false, retryAfterSeconds };
  }

  // Window expired: start a fresh window.
  if (new Date(row.window_start) < windowStart) {
    await query(
      "UPDATE rate_limits SET attempts = 1, window_start = NOW(), locked_until = NULL WHERE key = $1",
      [key]
    );
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const attempts = Number(row.attempts) + 1;
  if (attempts > maxAttempts) {
    const lockedUntil = new Date(now.getTime() + lockoutMs).toISOString();
    await query(
      "UPDATE rate_limits SET attempts = $2, locked_until = $3 WHERE key = $1",
      [key, attempts, lockedUntil]
    );
    return { allowed: false, retryAfterSeconds: Math.ceil(lockoutMs / 1000) };
  }

  await query("UPDATE rate_limits SET attempts = $2 WHERE key = $1", [key, attempts]);
  return { allowed: true, retryAfterSeconds: 0 };
}

// Clear a key's counter (call after a successful login).
export async function resetRateLimit(key: string): Promise<void> {
  await query("DELETE FROM rate_limits WHERE key = $1", [key]);
}

// Best-effort client IP behind the Caddy reverse proxy.
export function getClientIp(req: Request): string {
  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0].trim() || "unknown";
  }
  const realIp = req.headers.get("x-real-ip");
  if (realIp) {
    return realIp.trim();
  }
  return "unknown";
}
