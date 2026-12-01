import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { logAuditEvent } from "@/lib/audit-service";
import { z } from "zod";

const updateUserStatusSchema = z.object({
  userId: z.string().min(1),
  status: z.enum(["active", "suspended", "banned"]),
  role: z.enum(["user", "moderator", "admin"]).optional(),
});

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || "all";

    let sql = `
      SELECT 
        u.id, u.username, u.email, u.full_name, u.avatar_url, u.role, u.score, u.rank_badge, u.status, u.created_at,
        (SELECT COUNT(*) FROM fishing_spots WHERE created_by = u.id) as spots_count,
        (SELECT COUNT(*) FROM reviews WHERE user_id = u.id) as reviews_count
      FROM users u
      WHERE 1=1
    `;
    const params: any[] = [];

    if (search.trim()) {
      params.push(`%${search.trim().toLowerCase()}%`);
      sql += ` AND (LOWER(u.username) LIKE $${params.length} OR LOWER(u.email) LIKE $${params.length} OR LOWER(u.full_name) LIKE $${params.length})`;
    }

    if (status !== "all") {
      params.push(status);
      sql += ` AND u.status = $${params.length}`;
    }

    sql += ` ORDER BY u.score DESC, u.created_at DESC LIMIT 100`;

    const res = await query(sql, params);
    return NextResponse.json({ users: res.rows });
  } catch (error: any) {
    if (error.message === "FORBIDDEN" || error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    return NextResponse.json({ error: "Failed to fetch users" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    const parsed = updateUserStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const { userId, status, role } = parsed.data;

    // Prevent admin self-demotion or self-ban
    if (userId === admin.id && (status !== "active" || (role && role !== "admin"))) {
      return NextResponse.json({ error: "Cannot change your own admin account status" }, { status: 400 });
    }

    if (role) {
      await query("UPDATE users SET status = $1, role = $2, updated_at = NOW() WHERE id = $3", [status, role, userId]);
    } else {
      await query("UPDATE users SET status = $1, updated_at = NOW() WHERE id = $2", [status, userId]);
    }

    await logAuditEvent({
      actorId: admin.id,
      actorName: admin.fullName,
      action: "UPDATE_USER_STATUS",
      entityType: "user",
      entityId: userId,
      details: `Admin changed user ${userId} status to ${status}${role ? ` and role to ${role}` : ""}`,
    });

    return NextResponse.json({ success: true, message: "User updated successfully" });
  } catch (error: any) {
    if (error.message === "FORBIDDEN" || error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
  }
}
