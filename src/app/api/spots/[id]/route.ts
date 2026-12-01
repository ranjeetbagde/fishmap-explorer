import { NextRequest, NextResponse } from "next/server";
import { getSpotByIdOrSlug } from "@/lib/spots-service";
import { getCurrentUser } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = await getCurrentUser();
    const spot = await getSpotByIdOrSlug(id, user?.id);

    if (!spot) {
      return NextResponse.json({ error: "Spot not found" }, { status: 404 });
    }

    // Only allow unapproved spots to be seen by their creator or an admin
    if (spot.status !== "approved") {
      const isCreator = user && user.id === spot.created_by;
      const isAdmin = user && (user.role === "admin" || user.role === "moderator");
      if (!isCreator && !isAdmin) {
        return NextResponse.json({ error: "Spot not found or pending review" }, { status: 404 });
      }
    }

    return NextResponse.json({ spot });
  } catch (error: any) {
    console.error("Error fetching spot:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// Toggle save spot
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    const { id } = await params;

    const existing = await query(
      "SELECT id FROM saved_spots WHERE user_id = $1 AND spot_id = $2",
      [user.id, id]
    );

    if (existing.rows.length > 0) {
      await query("DELETE FROM saved_spots WHERE user_id = $1 AND spot_id = $2", [user.id, id]);
      return NextResponse.json({ saved: false });
    } else {
      await query(
        "INSERT INTO saved_spots (id, user_id, spot_id, created_at) VALUES ($1, $2, $3, NOW())",
        [`save_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, user.id, id]
      );
      return NextResponse.json({ saved: true });
    }
  } catch (error: any) {
    console.error("Error saving spot:", error);
    return NextResponse.json({ error: "Failed to update saved spot" }, { status: 500 });
  }
}
