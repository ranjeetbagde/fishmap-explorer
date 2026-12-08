import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyPassword, createSessionToken } from "@/lib/auth";
import { consumeRateLimit, resetRateLimit, getClientIp } from "@/lib/rate-limit";
import { z } from "zod";

const loginSchema = z.object({
  identifier: z.string().min(1, "Email or username is required"),
  password: z.string().min(1, "Password is required"),
});

// Brute-force protection: 5 failed logins per account (or 20 per IP)
// inside 15 minutes locks that key for 15 minutes.
const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_IP_MAX_ATTEMPTS = 20;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LOCKOUT_MS = 15 * 60 * 1000;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const { identifier, password } = parsed.data;
    const loginId = identifier.trim().toLowerCase();
    const clientIp = getClientIp(req);

    // Count this attempt before checking the password, so the limit applies
    // even when the account does not exist (no user-enumeration leak).
    const [accountLimit, ipLimit] = await Promise.all([
      consumeRateLimit(`login:account:${loginId}`, LOGIN_MAX_ATTEMPTS, LOGIN_WINDOW_MS, LOGIN_LOCKOUT_MS),
      consumeRateLimit(`login:ip:${clientIp}`, LOGIN_IP_MAX_ATTEMPTS, LOGIN_WINDOW_MS, LOGIN_LOCKOUT_MS),
    ]);
    if (!accountLimit.allowed || !ipLimit.allowed) {
      const retrySeconds = Math.max(accountLimit.retryAfterSeconds, ipLimit.retryAfterSeconds);
      const retryMinutes = Math.max(1, Math.ceil(retrySeconds / 60));
      return NextResponse.json(
        { error: `Too many login attempts. Please try again in ${retryMinutes} minute${retryMinutes === 1 ? "" : "s"}.` },
        { status: 429 }
      );
    }

    const res = await query(
      `SELECT id, username, email, password_hash, full_name, role, avatar_url, score, rank_badge, status
       FROM users 
       WHERE LOWER(email) = LOWER($1) OR LOWER(username) = LOWER($1)`,
      [identifier.trim()]
    );

    if (res.rows.length === 0) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const user = res.rows[0];

    // Banned accounts get the same generic message as a wrong password, so
    // the response never reveals whether an account exists or is banned.
    if (user.status === "banned") {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const isValid = await verifyPassword(password, user.password_hash);
    if (!isValid) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    // Login succeeded: clear the brute-force counters for this account and IP.
    await Promise.all([
      resetRateLimit(`login:account:${loginId}`),
      resetRateLimit(`login:ip:${clientIp}`),
    ]);

    const sessionUser = {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      avatarUrl: user.avatar_url,
      score: user.score,
      rankBadge: user.rank_badge,
      status: user.status,
    };

    const token = await createSessionToken(sessionUser);

    const response = NextResponse.json({
      success: true,
      user: sessionUser,
    });

    response.cookies.set("fishmap_session", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60, // 7 days
      path: "/",
    });

    return response;
  } catch (error: any) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
