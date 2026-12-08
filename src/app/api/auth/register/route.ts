import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { hashPassword, createSessionToken } from "@/lib/auth";
import { isEmailVerifiedForSignup, consumeVerifiedSignupOtp } from "@/lib/otp";
import { z } from "zod";

const registerSchema = z.object({
  username: z.string().min(3).max(30).regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  fullName: z.string().min(2, "Full name is required"),
  location: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const { username, email, password, fullName, location } = parsed.data;

    // Check existing — one generic message, so the response never reveals
    // whether the email or the username is the one already taken.
    const existing = await query(
      "SELECT id, username, email FROM users WHERE LOWER(email) = LOWER($1) OR LOWER(username) = LOWER($2)",
      [email.trim(), username.trim()]
    );

    if (existing.rows.length > 0) {
      return NextResponse.json({ error: "An account with this email or username already exists" }, { status: 409 });
    }

    // Signup requires a verified email OTP (verified within the last 15 min).
    const verified = await isEmailVerifiedForSignup(email);
    if (!verified) {
      return NextResponse.json({ error: "Please verify your email with the OTP first" }, { status: 400 });
    }

    const userId = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const passwordHash = await hashPassword(password);

    await query(
      `INSERT INTO users (id, username, email, password_hash, full_name, location, role, score, rank_badge, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'user', 0, 'Explorer', 'active', NOW(), NOW())`,
      [userId, username.trim(), email.trim().toLowerCase(), passwordHash, fullName.trim(), location || null]
    );

    // Single-use: the verified OTP cannot register a second account.
    await consumeVerifiedSignupOtp(email);

    const sessionUser = {
      id: userId,
      username: username.trim(),
      email: email.trim().toLowerCase(),
      fullName: fullName.trim(),
      role: "user" as const,
      avatarUrl: undefined,
      score: 0,
      rankBadge: "Explorer",
      status: "active" as const,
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
    console.error("Register error:", error);
    return NextResponse.json({ error: "Failed to register user" }, { status: 500 });
  }
}
