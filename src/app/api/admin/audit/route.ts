import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const limit = parseInt(searchParams.get("limit") || "100", 10);
    const entityType = searchParams.get("entityType") || undefined;

    let sql = `
      SELECT id, actor_id, actor_name, action, entity_type, entity_id, details, previous_value, new_value, created_at
      FROM audit_logs
    `;
    const params: any[] = [];

    if (entityType) {
      params.push(entityType);
      sql += ` WHERE entity_type = $1`;
    }

    params.push(limit);
    sql += ` ORDER BY created_at DESC LIMIT $${params.length}`;

    const res = await query(sql, params);
    return NextResponse.json({ logs: res.rows });
  } catch (error: any) {
    if (error.message === "FORBIDDEN" || error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    return NextResponse.json({ error: "Failed to fetch audit logs" }, { status: 500 });
  }
}
