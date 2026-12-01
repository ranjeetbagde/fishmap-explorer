import { query } from "./db";
import { awardContributionPoints } from "./contributor-service";
import { logAuditEvent } from "./audit-service";

export interface FishingSpotRecord {
  id: string;
  slug: string;
  name: string;
  description?: string;
  water_body_type: string;
  latitude: number;
  longitude: number;
  state?: string;
  district?: string;
  status: "pending" | "approved" | "rejected" | "changes_requested" | "hidden";
  created_by?: string;
  creator_name?: string;
  creator_username?: string;
  approved_by?: string;
  approved_at?: string;
  rejection_reason?: string;
  admin_note?: string;
  cover_image_url?: string;
  images: string[];
  created_at: string;
  updated_at: string;
  species?: Array<{
    species_id: string;
    common_name: string;
    scientific_name: string;
    primary_image?: string;
  }>;
  avg_rating?: number;
  reviews_count?: number;
}

export { WATER_BODY_TYPES, type WaterBodyType } from "./constants";

export async function getPublicMapSpots(options: {
  bounds?: { minLat: number; maxLat: number; minLng: number; maxLng: number };
  speciesId?: string;
  waterBodyType?: string;
  state?: string;
  district?: string;
  search?: string;
  limit?: number;
}) {
  const { bounds, speciesId, waterBodyType, state, district, search, limit = 200 } = options;
  const conditions: string[] = ["fs.status = 'approved'"];
  const params: any[] = [];

  if (bounds) {
    params.push(bounds.minLat, bounds.maxLat, bounds.minLng, bounds.maxLng);
    const i = params.length - 3;
    conditions.push(`fs.latitude BETWEEN $${i} AND $${i + 1} AND fs.longitude BETWEEN $${i + 2} AND $${i + 3}`);
  }

  if (speciesId) {
    params.push(speciesId);
    conditions.push(
      `EXISTS (SELECT 1 FROM spot_species ss WHERE ss.spot_id = fs.id AND ss.species_id = $${params.length})`
    );
  }

  if (waterBodyType) {
    params.push(waterBodyType);
    conditions.push(`fs.water_body_type = $${params.length}`);
  }

  if (state) {
    params.push(state);
    conditions.push(`LOWER(fs.state) = LOWER($${params.length})`);
  }

  if (district) {
    params.push(district);
    conditions.push(`LOWER(fs.district) = LOWER($${params.length})`);
  }

  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    const pIdx = params.length;
    conditions.push(
      `(LOWER(fs.name) LIKE $${pIdx} OR LOWER(COALESCE(fs.district, '')) LIKE $${pIdx} OR LOWER(COALESCE(fs.state, '')) LIKE $${pIdx} OR EXISTS (
        SELECT 1 FROM spot_species ss 
        JOIN fish_species fsp ON fsp.species_id = ss.species_id
        WHERE ss.spot_id = fs.id AND (LOWER(fsp.common_name) LIKE $${pIdx} OR LOWER(fsp.scientific_name) LIKE $${pIdx})
      ))`
    );
  }

  params.push(limit);
  const limitIdx = params.length;

  const sql = `
    SELECT 
      fs.id,
      fs.slug,
      fs.name,
      fs.description,
      fs.water_body_type,
      fs.latitude,
      fs.longitude,
      fs.state,
      fs.district,
      fs.status,
      fs.cover_image_url,
      fs.images,
      fs.created_at,
      u.full_name as creator_name,
      u.username as creator_username,
      COALESCE(
        (SELECT json_agg(json_build_object(
          'species_id', sp.species_id, 
          'common_name', sp.common_name, 
          'scientific_name', sp.scientific_name,
          'primary_image', (SELECT image_url FROM fish_species_images WHERE species_id = sp.species_id ORDER BY is_primary DESC LIMIT 1)
        ))
         FROM spot_species ss 
         JOIN fish_species sp ON sp.species_id = ss.species_id
         WHERE ss.spot_id = fs.id),
        '[]'::json
      ) as species,
      COALESCE((SELECT AVG(rating)::numeric(2,1) FROM reviews WHERE spot_id = fs.id AND status = 'approved'), 0) as avg_rating,
      COALESCE((SELECT COUNT(*) FROM reviews WHERE spot_id = fs.id AND status = 'approved'), 0) as reviews_count
    FROM fishing_spots fs
    LEFT JOIN users u ON u.id = fs.created_by
    WHERE ${conditions.join(" AND ")}
    ORDER BY fs.created_at DESC
    LIMIT $${limitIdx}
  `;

  const res = await query(sql, params);
  return res.rows;
}

export async function getSpotByIdOrSlug(idOrSlug: string, currentUserId?: string) {
  const res = await query(
    `SELECT 
      fs.*,
      u.full_name as creator_name,
      u.username as creator_username,
      u.avatar_url as creator_avatar,
      u.score as creator_score,
      u.rank_badge as creator_badge,
      COALESCE((SELECT AVG(rating)::numeric(2,1) FROM reviews WHERE spot_id = fs.id AND status = 'approved'), 0) as avg_rating,
      COALESCE((SELECT COUNT(*) FROM reviews WHERE spot_id = fs.id AND status = 'approved'), 0) as reviews_count
     FROM fishing_spots fs
     LEFT JOIN users u ON u.id = fs.created_by
     WHERE fs.id = $1 OR fs.slug = $1`,
    [idOrSlug]
  );

  if (res.rows.length === 0) return null;
  const spot = res.rows[0];

  // Species at this spot
  const speciesRes = await query(
    `SELECT sp.species_id, sp.common_name, sp.scientific_name, sp.water_type, sp.typical_size,
      (SELECT image_url FROM fish_species_images WHERE species_id = sp.species_id ORDER BY is_primary DESC LIMIT 1) as primary_image
     FROM spot_species ss
     JOIN fish_species sp ON sp.species_id = ss.species_id
     WHERE ss.spot_id = $1`,
    [spot.id]
  );
  spot.species = speciesRes.rows;

  // Check if saved by current user
  if (currentUserId) {
    const savedRes = await query(
      "SELECT 1 FROM saved_spots WHERE user_id = $1 AND spot_id = $2",
      [currentUserId, spot.id]
    );
    spot.is_saved = savedRes.rows.length > 0;
  } else {
    spot.is_saved = false;
  }

  return spot;
}

export async function getUserSpots(userId: string, statusFilter = "all") {
  const conditions = ["fs.created_by = $1"];
  const params: any[] = [userId];

  if (statusFilter !== "all") {
    params.push(statusFilter);
    conditions.push(`fs.status = $${params.length}`);
  }

  const sql = `
    SELECT 
      fs.*,
      COALESCE(
        (SELECT json_agg(json_build_object(
          'species_id', sp.species_id, 
          'common_name', sp.common_name, 
          'scientific_name', sp.scientific_name
        ))
         FROM spot_species ss 
         JOIN fish_species sp ON sp.species_id = ss.species_id
         WHERE ss.spot_id = fs.id),
        '[]'::json
      ) as species,
      COALESCE((SELECT AVG(rating)::numeric(2,1) FROM reviews WHERE spot_id = fs.id AND status = 'approved'), 0) as avg_rating,
      COALESCE((SELECT COUNT(*) FROM reviews WHERE spot_id = fs.id AND status = 'approved'), 0) as reviews_count
    FROM fishing_spots fs
    WHERE ${conditions.join(" AND ")}
    ORDER BY fs.created_at DESC
  `;

  const res = await query(sql, params);
  return res.rows;
}

export async function createSpotSubmission(data: {
  userId: string;
  name: string;
  description?: string;
  waterBodyType: string;
  latitude: number;
  longitude: number;
  state?: string;
  district?: string;
  speciesIds: string[];
  coverImageUrl?: string;
  images?: string[];
}) {
  const spotId = `spot_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const slug = `${data.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")}-${Date.now().toString().slice(-4)}`;

  const imagesArray = data.images && data.images.length > 0 ? data.images : (data.coverImageUrl ? [data.coverImageUrl] : []);
  const cover = data.coverImageUrl || (imagesArray.length > 0 ? imagesArray[0] : null);

  await query(
    `INSERT INTO fishing_spots (
      id, slug, name, description, water_body_type, latitude, longitude,
      state, district, status, created_by, cover_image_url, images, created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending', $10, $11, $12, NOW(), NOW())`,
    [
      spotId,
      slug,
      data.name,
      data.description || null,
      data.waterBodyType,
      data.latitude,
      data.longitude,
      data.state || null,
      data.district || null,
      data.userId,
      cover,
      imagesArray,
    ]
  );

  // Add species
  for (const sId of data.speciesIds) {
    if (sId && sId.trim()) {
      await query(
        `INSERT INTO spot_species (id, spot_id, species_id, created_by, status, created_at)
         VALUES ($1, $2, $3, $4, 'verified', NOW())
         ON CONFLICT (spot_id, species_id) DO NOTHING`,
        [`ss_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, spotId, sId.trim(), data.userId]
      );
    }
  }

  // Award +2 points for submitting spot
  await awardContributionPoints({
    userId: data.userId,
    actionType: "spot_submitted",
    entityType: "spot",
    entityId: spotId,
    description: `Submitted new spot: ${data.name} (Pending review)`,
  });

  return { id: spotId, slug, status: "pending" };
}

export async function adminReviewSpot(options: {
  spotId: string;
  adminId: string;
  adminName: string;
  action: "approve" | "reject" | "request_changes" | "hide" | "restore";
  rejectionReason?: string;
  adminNote?: string;
  editData?: Partial<{
    name: string;
    description: string;
    waterBodyType: string;
    latitude: number;
    longitude: number;
    state: string;
    district: string;
    speciesIds: string[];
  }>;
}) {
  const { spotId, adminId, adminName, action, rejectionReason, adminNote, editData } = options;

  const currentRes = await query("SELECT * FROM fishing_spots WHERE id = $1", [spotId]);
  if (currentRes.rows.length === 0) {
    throw new Error("Spot not found");
  }
  const current = currentRes.rows[0];

  let newStatus = current.status;
  if (action === "approve") newStatus = "approved";
  else if (action === "reject") newStatus = "rejected";
  else if (action === "request_changes") newStatus = "changes_requested";
  else if (action === "hide") newStatus = "hidden";
  else if (action === "restore") newStatus = "approved";

  // If edit data provided (e.g. admin correcting coordinates or details)
  if (editData) {
    const fields: string[] = [];
    const params: any[] = [];
    if (editData.name) {
      params.push(editData.name);
      fields.push(`name = $${params.length}`);
    }
    if (editData.description !== undefined) {
      params.push(editData.description);
      fields.push(`description = $${params.length}`);
    }
    if (editData.waterBodyType) {
      params.push(editData.waterBodyType);
      fields.push(`water_body_type = $${params.length}`);
    }
    if (editData.latitude !== undefined && editData.longitude !== undefined) {
      params.push(editData.latitude, editData.longitude);
      fields.push(`latitude = $${params.length - 1}`, `longitude = $${params.length}`);
    }
    if (editData.state) {
      params.push(editData.state);
      fields.push(`state = $${params.length}`);
    }
    if (editData.district) {
      params.push(editData.district);
      fields.push(`district = $${params.length}`);
    }
    if (fields.length > 0) {
      params.push(spotId);
      await query(
        `UPDATE fishing_spots SET ${fields.join(", ")}, updated_at = NOW() WHERE id = $${params.length}`,
        params
      );
    }
    if (editData.speciesIds) {
      await query("DELETE FROM spot_species WHERE spot_id = $1", [spotId]);
      for (const sId of editData.speciesIds) {
        await query(
          `INSERT INTO spot_species (id, spot_id, species_id, status, created_at)
           VALUES ($1, $2, $3, 'verified', NOW())`,
          [`ss_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, spotId, sId]
        );
      }
    }
  }

  // Update status and audit info
  await query(
    `UPDATE fishing_spots 
     SET status = $1, approved_by = $2, approved_at = CASE WHEN $1 = 'approved' THEN NOW() ELSE approved_at END,
         rejection_reason = $3, admin_note = $4, updated_at = NOW()
     WHERE id = $5`,
    [newStatus, adminId, rejectionReason || null, adminNote || null, spotId]
  );

  // If approved and was previously pending, award author +25 points
  if (action === "approve" && current.status !== "approved" && current.created_by) {
    await awardContributionPoints({
      userId: current.created_by,
      actionType: "spot_approved",
      entityType: "spot",
      entityId: spotId,
      description: `Spot approved: ${current.name}`,
    });
  }

  // Log audit event
  await logAuditEvent({
    actorId: adminId,
    actorName: adminName,
    action: `SPOT_${action.toUpperCase()}`,
    entityType: "spot",
    entityId: spotId,
    details: rejectionReason || adminNote || `Changed spot status to ${newStatus}`,
    previousValue: { status: current.status },
    newValue: { status: newStatus },
  });

  return { success: true, status: newStatus };
}

export async function getAdminSpots(options: {
  status?: string;
  search?: string;
  limit?: number;
  offset?: number;
}) {
  const { status, search, limit = 50, offset = 0 } = options;
  const conditions: string[] = ["1=1"];
  const params: any[] = [];

  if (status && status !== "all") {
    params.push(status);
    conditions.push(`fs.status = $${params.length}`);
  }

  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    conditions.push(
      `(LOWER(fs.name) LIKE $${params.length} OR LOWER(COALESCE(fs.district, '')) LIKE $${params.length} OR LOWER(COALESCE(fs.state, '')) LIKE $${params.length})`
    );
  }

  const whereClause = conditions.join(" AND ");

  const countRes = await query(`SELECT COUNT(*) as total FROM fishing_spots fs WHERE ${whereClause}`, params);
  const total = parseInt(countRes.rows[0]?.total || "0", 10);

  params.push(limit);
  const limitIdx = params.length;
  params.push(offset);
  const offsetIdx = params.length;

  const sql = `
    SELECT 
      fs.*,
      u.full_name as creator_name,
      u.username as creator_username,
      u.email as creator_email,
      COALESCE(
        (SELECT json_agg(json_build_object('species_id', sp.species_id, 'common_name', sp.common_name))
         FROM spot_species ss 
         JOIN fish_species sp ON sp.species_id = ss.species_id
         WHERE ss.spot_id = fs.id),
        '[]'::json
      ) as species
    FROM fishing_spots fs
    LEFT JOIN users u ON u.id = fs.created_by
    WHERE ${whereClause}
    ORDER BY 
      CASE WHEN fs.status = 'pending' THEN 0 ELSE 1 END,
      fs.created_at DESC
    LIMIT $${limitIdx} OFFSET $${offsetIdx}
  `;

  const res = await query(sql, params);
  return { spots: res.rows, total, limit, offset };
}
