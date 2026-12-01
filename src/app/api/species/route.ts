import { NextRequest, NextResponse } from "next/server";
import { searchFishSpecies } from "@/lib/species-service";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q") || "";
    const limit = parseInt(searchParams.get("limit") || "25", 10);
    const activeOnly = searchParams.get("all") !== "true";

    const species = await searchFishSpecies(q, limit, activeOnly);
    // Dedupe by common name: the seed holds taxonomic synonyms as separate
    // rows (e.g. Barbus vs Puntius amphibius), so the same name can appear
    // twice. Keep the first row per name — but prefer the row that HAS a
    // real photo, so a name never shows the generic fallback while a twin
    // row holds a real photo for it.
    const byName = new Map<string, (typeof species)[number]>();
    for (const s of species) {
      const key = s.common_name.trim().toLowerCase();
      const cur = byName.get(key);
      if (!cur || (!cur.primary_image && s.primary_image)) byName.set(key, s);
    }
    const deduped = [...byName.values()];
    return NextResponse.json({ species: deduped });
  } catch (error: any) {
    console.error("Error searching species:", error);
    return NextResponse.json({ error: "Failed to search species" }, { status: 500 });
  }
}
