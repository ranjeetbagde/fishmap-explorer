import { NextRequest, NextResponse } from "next/server";
import { getPublicMapSpots, createSpotSubmission } from "@/lib/spots-service";
import { getCurrentUser } from "@/lib/auth";
import { z } from "zod";

const submitSpotSchema = z.object({
  name: z.string().min(3, "Spot name must be at least 3 characters").max(100),
  description: z.string().max(2000).optional(),
  waterBodyType: z.string().min(1, "Please select water body type"),
  latitude: z.number().min(6).max(38, "Latitude must be within India bounds"),
  longitude: z.number().min(68).max(98, "Longitude must be within India bounds"),
  state: z.string().optional(),
  district: z.string().optional(),
  speciesIds: z.array(z.string()).min(1, "Please select at least one reported fish species"),
  coverImageUrl: z.string().optional(),
  images: z.array(z.string()).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    let bounds: { minLat: number; maxLat: number; minLng: number; maxLng: number } | undefined;
    const minLat = searchParams.get("minLat");
    const maxLat = searchParams.get("maxLat");
    const minLng = searchParams.get("minLng");
    const maxLng = searchParams.get("maxLng");

    if (minLat && maxLat && minLng && maxLng) {
      bounds = {
        minLat: parseFloat(minLat),
        maxLat: parseFloat(maxLat),
        minLng: parseFloat(minLng),
        maxLng: parseFloat(maxLng),
      };
    }

    const speciesId = searchParams.get("speciesId") || undefined;
    const waterBodyType = searchParams.get("waterBodyType") || undefined;
    const state = searchParams.get("state") || undefined;
    const district = searchParams.get("district") || undefined;
    const search = searchParams.get("search") || undefined;
    const limit = parseInt(searchParams.get("limit") || "250", 10);

    const spots = await getPublicMapSpots({
      bounds,
      speciesId,
      waterBodyType,
      state,
      district,
      search,
      limit,
    });

    return NextResponse.json({ spots });
  } catch (error: any) {
    console.error("Error fetching map spots:", error);
    return NextResponse.json({ error: "Failed to fetch fishing spots" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required to submit a fishing spot" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = submitSpotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid submission" }, { status: 400 });
    }

    const result = await createSpotSubmission({
      userId: user.id,
      ...parsed.data,
    });

    return NextResponse.json({
      success: true,
      message: "Spot submitted successfully! It is now pending admin review before going live.",
      spot: result,
    });
  } catch (error: any) {
    console.error("Error submitting spot:", error);
    return NextResponse.json({ error: error.message || "Failed to submit spot" }, { status: 500 });
  }
}
