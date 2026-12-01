import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { z } from "zod";

const updateProfileSchema = z.object({
  fullName: z.string().min(2).max(100).optional(),
  bio: z.string().max(500).optional(),
  location: z.string().max(100).optional(),
  avatarUrl: z.string().optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const { fullName, bio, location, avatarUrl } = parsed.data;

    const fields: string[] = [];
    const params: any[] = [];

    if (fullName !== undefined) {
      params.push(fullName.trim());
      fields.push(`full_name = $${params.length}`);
    }
    if (bio !== undefined) {
      params.push(bio.trim());
      fields.push(`bio = $${params.length}`);
    }
    if (location !== undefined) {
      params.push(location.trim());
      fields.push(`location = $${params.length}`);
    }
    if (avatarUrl !== undefined) {
      params.push(avatarUrl);
      fields.push(`avatar_url = $${params.length}`);
    }

    if (fields.length === 0) {
      return NextResponse.json({ error: "No fields provided to update" }, { status: 400 });
    }

    params.push(user.id);
    const sql = `UPDATE users SET ${fields.join(", ")}, updated_at = NOW() WHERE id = $${params.length} RETURNING id, username, email, full_name, avatar_url, location, bio, score, rank_badge`;

    const res = await query(sql, params);
    return NextResponse.json({ success: true, user: res.rows[0] });
  } catch (error: any) {
    console.error("Profile update error:", error);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
