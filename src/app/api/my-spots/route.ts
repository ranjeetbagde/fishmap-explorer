import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getUserSpots } from "@/lib/spots-service";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") || "all";

    const spots = await getUserSpots(user.id, status);

    // Compute status counts for user tabs
    const allUserSpots = await getUserSpots(user.id, "all");
    const counts = {
      all: allUserSpots.length,
      approved: allUserSpots.filter((s: any) => s.status === "approved").length,
      pending: allUserSpots.filter((s: any) => s.status === "pending").length,
      rejected: allUserSpots.filter((s: any) => s.status === "rejected").length,
      changes_requested: allUserSpots.filter((s: any) => s.status === "changes_requested").length,
    };

    return NextResponse.json({ spots, counts });
  } catch (error: any) {
    console.error("Error fetching my spots:", error);
    return NextResponse.json({ error: "Failed to fetch user spots" }, { status: 500 });
  }
}
