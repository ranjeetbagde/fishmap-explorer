import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getAdminSpots, adminReviewSpot } from "@/lib/spots-service";
import { z } from "zod";

const reviewActionSchema = z.object({
  spotId: z.string().min(1),
  action: z.enum(["approve", "reject", "request_changes", "hide", "restore"]),
  rejectionReason: z.string().optional(),
  adminNote: z.string().optional(),
  editData: z.object({
    name: z.string().optional(),
    description: z.string().optional(),
    waterBodyType: z.string().optional(),
    latitude: z.number().optional(),
    longitude: z.number().optional(),
    state: z.string().optional(),
    district: z.string().optional(),
    speciesIds: z.array(z.string()).optional(),
  }).optional(),
});

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") || "all";
    const search = searchParams.get("search") || undefined;
    const limit = parseInt(searchParams.get("limit") || "50", 10);
    const offset = parseInt(searchParams.get("offset") || "0", 10);

    const data = await getAdminSpots({ status, search, limit, offset });
    return NextResponse.json(data);
  } catch (error: any) {
    if (error.message === "FORBIDDEN" || error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("Admin spots error:", error);
    return NextResponse.json({ error: "Failed to fetch spots" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    const parsed = reviewActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid review data" }, { status: 400 });
    }

    const { spotId, action, rejectionReason, adminNote, editData } = parsed.data;

    const result = await adminReviewSpot({
      spotId,
      adminId: admin.id,
      adminName: admin.fullName,
      action,
      rejectionReason,
      adminNote,
      editData,
    });

    return NextResponse.json({
      success: true,
      message: `Spot ${action}ed successfully`,
      result,
    });
  } catch (error: any) {
    if (error.message === "FORBIDDEN" || error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("Admin spot review error:", error);
    return NextResponse.json({ error: error.message || "Failed to update spot" }, { status: 500 });
  }
}
