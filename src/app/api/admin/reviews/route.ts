import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { logAuditEvent } from "@/lib/audit-service";
import { z } from "zod";

const updateReviewSchema = z.object({
  reviewId: z.string().min(1),
  status: z.enum(["approved", "hidden"]),
  action: z.enum(["update_status", "delete"]).optional(),
});

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") || "all";

    let sql = `
      SELECT 
        r.id, r.spot_id, r.user_id, r.rating, r.comment, r.images, r.status, r.created_at,
        u.username, u.full_name, u.avatar_url,
        fs.name as spot_name, fs.slug as spot_slug
      FROM reviews r
      JOIN users u ON u.id = r.user_id
      JOIN fishing_spots fs ON fs.id = r.spot_id
    `;
    const params: any[] = [];

    if (status !== "all") {
      params.push(status);
      sql += ` WHERE r.status = $1`;
    }

    sql += ` ORDER BY r.created_at DESC LIMIT 100`;

    const res = await query(sql, params);
    return NextResponse.json({ reviews: res.rows });
  } catch (error: any) {
    if (error.message === "FORBIDDEN" || error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    return NextResponse.json({ error: "Failed to fetch reviews" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    const parsed = updateReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const { reviewId, status, action } = parsed.data;

    if (action === "delete") {
      await query("DELETE FROM reviews WHERE id = $1", [reviewId]);
      await logAuditEvent({
        actorId: admin.id,
        actorName: admin.fullName,
        action: "DELETE_REVIEW",
        entityType: "review",
        entityId: reviewId,
        details: `Deleted inappropriate review ${reviewId}`,
      });
      return NextResponse.json({ success: true, message: "Review deleted successfully" });
    }

    await query("UPDATE reviews SET status = $1, updated_at = NOW() WHERE id = $2", [status, reviewId]);

    await logAuditEvent({
      actorId: admin.id,
      actorName: admin.fullName,
      action: "MODERATE_REVIEW",
      entityType: "review",
      entityId: reviewId,
      details: `Moderated review ${reviewId} to ${status}`,
    });

    return NextResponse.json({ success: true, message: `Review status updated to ${status}` });
  } catch (error: any) {
    if (error.message === "FORBIDDEN" || error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    return NextResponse.json({ error: "Failed to moderate review" }, { status: 500 });
  }
}
