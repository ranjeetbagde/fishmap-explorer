import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { logAuditEvent } from "@/lib/audit-service";
import { z } from "zod";

const updateReportSchema = z.object({
  reportId: z.string().min(1),
  status: z.enum(["pending", "resolved", "dismissed"]),
  adminNotes: z.string().optional(),
});

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") || "all";

    let sql = `
      SELECT 
        r.id, r.target_type, r.target_id, r.reason_type, r.description, r.status, r.admin_notes, r.created_at,
        u.username as reporter_username, u.full_name as reporter_name
      FROM reports r
      LEFT JOIN users u ON u.id = r.reported_by
    `;

    const params: any[] = [];
    if (status !== "all") {
      params.push(status);
      sql += ` WHERE r.status = $1`;
    }

    sql += ` ORDER BY r.created_at DESC LIMIT 100`;

    const res = await query(sql, params);
    return NextResponse.json({ reports: res.rows });
  } catch (error: any) {
    if (error.message === "FORBIDDEN" || error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    return NextResponse.json({ error: "Failed to fetch reports" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    const parsed = updateReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const { reportId, status, adminNotes } = parsed.data;

    await query(
      `UPDATE reports SET status = $1, admin_notes = $2 WHERE id = $3`,
      [status, adminNotes || null, reportId]
    );

    await logAuditEvent({
      actorId: admin.id,
      actorName: admin.fullName,
      action: `REPORT_${status.toUpperCase()}`,
      entityType: "report",
      entityId: reportId,
      details: `Report ${reportId} marked as ${status}. Notes: ${adminNotes || "None"}`,
    });

    return NextResponse.json({ success: true, message: `Report marked as ${status}` });
  } catch (error: any) {
    if (error.message === "FORBIDDEN" || error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    return NextResponse.json({ error: "Failed to update report" }, { status: 500 });
  }
}
