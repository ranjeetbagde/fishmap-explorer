import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  getAllSpeciesAdmin,
  createSpecies,
  updateSpecies,
  toggleSpeciesActive,
} from "@/lib/species-service";
import { logAuditEvent } from "@/lib/audit-service";
import { z } from "zod";

const createSpeciesSchema = z.object({
  species_id: z.string().optional(),
  scientific_name: z.string().min(2, "Scientific name required"),
  common_name: z.string().min(2, "Common name required"),
  genus: z.string().optional(),
  family: z.string().optional(),
  order_name: z.string().optional(),
  water_type: z.string().optional(),
  habitat: z.string().optional(),
  conservation_status: z.string().optional(),
  identification_summary: z.string().optional(),
  typical_size: z.string().optional(),
  maximum_size: z.string().optional(),
  fishing_relevance: z.string().optional(),
  image_url: z.string().optional(),
  local_names: z.array(z.object({
    language: z.string(),
    name: z.string(),
    name_type: z.string().default("local"),
  })).optional(),
  synonyms: z.array(z.string()).optional(),
});

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || undefined;
    const family = searchParams.get("family") || undefined;
    const isActive = searchParams.has("active") ? searchParams.get("active") === "true" : undefined;
    const limit = parseInt(searchParams.get("limit") || "50", 10);
    const offset = parseInt(searchParams.get("offset") || "0", 10);

    const data = await getAllSpeciesAdmin({ search, family, isActive, limit, offset });
    return NextResponse.json(data);
  } catch (error: any) {
    if (error.message === "FORBIDDEN" || error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("Admin species fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch species" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    const parsed = createSpeciesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid species data" }, { status: 400 });
    }

    const result = await createSpecies(parsed.data);

    await logAuditEvent({
      actorId: admin.id,
      actorName: admin.fullName,
      action: "CREATE_SPECIES",
      entityType: "species",
      entityId: result.speciesId,
      details: `Created new species: ${parsed.data.common_name} (${parsed.data.scientific_name})`,
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    if (error.message === "FORBIDDEN" || error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("Admin create species error:", error);
    return NextResponse.json({ error: "Failed to create species" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    const { speciesId, action, ...updates } = body;

    if (!speciesId) {
      return NextResponse.json({ error: "Species ID required" }, { status: 400 });
    }

    if (action === "toggle_active") {
      const isActive = Boolean(body.isActive);
      await toggleSpeciesActive(speciesId, isActive);
      await logAuditEvent({
        actorId: admin.id,
        actorName: admin.fullName,
        action: isActive ? "ACTIVATE_SPECIES" : "DEACTIVATE_SPECIES",
        entityType: "species",
        entityId: speciesId,
        details: `${isActive ? "Activated" : "Deactivated"} species ${speciesId}`,
      });
      return NextResponse.json({ success: true, isActive });
    }

    await updateSpecies(speciesId, updates);
    await logAuditEvent({
      actorId: admin.id,
      actorName: admin.fullName,
      action: "UPDATE_SPECIES",
      entityType: "species",
      entityId: speciesId,
      details: `Updated species attributes`,
      newValue: updates,
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error.message === "FORBIDDEN" || error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("Admin update species error:", error);
    return NextResponse.json({ error: "Failed to update species" }, { status: 500 });
  }
}
