import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { query } from "./db";

const AUTH_SECRET = process.env.AUTH_SECRET;
if (!AUTH_SECRET) {
  throw new Error(
    "AUTH_SECRET is not set. Copy .env.example to .env.local and set a long random AUTH_SECRET."
  );
}
const JWT_SECRET = new TextEncoder().encode(AUTH_SECRET);

export interface UserSession {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: "user" | "admin" | "moderator";
  avatarUrl?: string;
  score: number;
  rankBadge: string;
  status: "active" | "suspended" | "banned";
}

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSessionToken(user: UserSession): Promise<string> {
  return new SignJWT({
    id: user.id,
    username: user.username,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    avatarUrl: user.avatarUrl,
    score: user.score,
    rankBadge: user.rankBadge,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(JWT_SECRET);
}

export async function verifySessionToken(token: string): Promise<UserSession | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return {
      id: payload.id as string,
      username: payload.username as string,
      email: payload.email as string,
      fullName: payload.fullName as string,
      role: payload.role as "user" | "admin" | "moderator",
      avatarUrl: payload.avatarUrl as string | undefined,
      score: (payload.score as number) || 0,
      rankBadge: (payload.rankBadge as string) || "Explorer",
      status: "active",
    };
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<UserSession | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("fishmap_session")?.value;
    if (!token) return null;

    const session = await verifySessionToken(token);
    if (!session) return null;

    // Verify user is still active in database
    const res = await query(
      "SELECT id, username, email, full_name, role, avatar_url, score, rank_badge, status FROM users WHERE id = $1",
      [session.id]
    );

    if (res.rows.length === 0) return null;
    const user = res.rows[0];
    if (user.status !== "active") return null;

    return {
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
  } catch {
    return null;
  }
}

export async function requireAuth(): Promise<UserSession> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}

export async function requireAdmin(): Promise<UserSession> {
  const user = await getCurrentUser();
  if (!user || (user.role !== "admin" && user.role !== "moderator")) {
    throw new Error("FORBIDDEN");
  }
  return user;
}
