import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { z } from "zod";

const reportSchema = z.object({
  targetType: z.enum(["spot", "review", "species", "user"]),
  targetId: z.string().min(1),
  reasonType: z.enum([
    "wrong_location",
    "wrong_species",
    "duplicate",
    "inappropriate",
    "prohibited",
    "incorrect_info",
    "other",
  ]),
  description: z.string().max(1000).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required to submit reports" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = reportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid report data" }, { status: 400 });
    }

    const { targetType, targetId, reasonType, description } = parsed.data;
    const reportId = `rep_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    await query(
      `INSERT INTO reports (id, target_type, target_id, reported_by, reason_type, description, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'pending', NOW())`,
      [reportId, targetType, targetId, user.id, reasonType, description || null]
    );

    return NextResponse.json({
      success: true,
      message: "Report submitted to moderators. Thank you for keeping FishMap India accurate.",
      reportId,
    });
  } catch (error: any) {
    console.error("Error creating report:", error);
    return NextResponse.json({ error: "Failed to submit report" }, { status: 500 });
  }
}
