import { NextRequest, NextResponse } from "next/server";
import { getSpeciesById } from "@/lib/species-service";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const species = await getSpeciesById(id);
    if (!species) {
      return NextResponse.json({ error: "Fish species not found" }, { status: 404 });
    }
    return NextResponse.json({ species });
  } catch (error: any) {
    console.error("Error fetching species:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
