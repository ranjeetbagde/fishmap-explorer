import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { getRecentAuditLogs } from "@/lib/audit-service";

export async function GET() {
  try {
    await requireAdmin();

    const [
      usersCount,
      spotsStatusCounts,
      speciesCount,
      reviewsCount,
      pendingReportsCount,
      recentSpots,
      auditLogs,
    ] = await Promise.all([
      query("SELECT COUNT(*) as count FROM users"),
      query(`
        SELECT 
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status = 'approved') as approved,
          COUNT(*) FILTER (WHERE status = 'pending') as pending,
          COUNT(*) FILTER (WHERE status = 'rejected') as rejected,
          COUNT(*) FILTER (WHERE status = 'changes_requested') as changes_requested,
          COUNT(*) FILTER (WHERE status = 'hidden') as hidden
        FROM fishing_spots
      `),
      query("SELECT COUNT(*) as count, COUNT(*) FILTER (WHERE is_active = true) as active FROM fish_species"),
      query("SELECT COUNT(*) as count FROM reviews"),
      query("SELECT COUNT(*) as count FROM reports WHERE status = 'pending'"),
      query(`
        SELECT fs.id, fs.name, fs.water_body_type, fs.status, fs.created_at, u.username as creator_name
        FROM fishing_spots fs
        LEFT JOIN users u ON u.id = fs.created_by
        ORDER BY fs.created_at DESC
        LIMIT 5
      `),
      getRecentAuditLogs(6),
    ]);

    const spotStats = spotsStatusCounts.rows[0] || {};
    const speciesStats = speciesCount.rows[0] || {};

    return NextResponse.json({
      users: parseInt(usersCount.rows[0]?.count || "0", 10),
      spots: {
        total: parseInt(spotStats.total || "0", 10),
        approved: parseInt(spotStats.approved || "0", 10),
        pending: parseInt(spotStats.pending || "0", 10),
        rejected: parseInt(spotStats.rejected || "0", 10),
        changes_requested: parseInt(spotStats.changes_requested || "0", 10),
        hidden: parseInt(spotStats.hidden || "0", 10),
      },
      species: {
        total: parseInt(speciesStats.count || "0", 10),
        active: parseInt(speciesStats.active || "0", 10),
      },
      reviews: parseInt(reviewsCount.rows[0]?.count || "0", 10),
      pendingReports: parseInt(pendingReportsCount.rows[0]?.count || "0", 10),
      recentSpots: recentSpots.rows,
      auditLogs,
    });
  } catch (error: any) {
    if (error.message === "FORBIDDEN" || error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("Admin stats error:", error);
    return NextResponse.json({ error: "Failed to fetch admin stats" }, { status: 500 });
  }
}
