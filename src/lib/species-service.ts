import { query } from "./db";

export interface FishSpeciesRecord {
  id: string;
  species_id: string;
  scientific_name: string;
  common_name: string;
  genus?: string;
  family?: string;
  order_name?: string;
  class_name?: string;
  phylum?: string;
  water_type?: string;
  habitat?: string;
  preferred_habitat?: string;
  native_status?: string;
  endemic_status?: string;
  introduced_status?: string;
  invasive_status?: string;
  conservation_status?: string;
  identification_summary?: string;
  typical_size?: string;
  maximum_size?: string;
  fishing_relevance?: string;
  commonly_reported_by_anglers?: string;
  suitable_for_fishing_spot_database?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  primary_image?: string;
  local_names?: Array<{ language: string; name: string; name_type: string }>;
  synonyms?: string[];
  distribution?: Array<{ state?: string; region?: string; basin?: string; notes?: string }>;
}

export async function searchFishSpecies(searchTerm: string, limit = 20, activeOnly = true) {
  const term = searchTerm.trim().toLowerCase();
  if (!term) {
    const defaultRes = await query<FishSpeciesRecord>(
      `SELECT fs.*, 
        (SELECT image_url FROM fish_species_images WHERE species_id = fs.species_id ORDER BY is_primary DESC, created_at ASC LIMIT 1) as primary_image
       FROM fish_species fs
       WHERE ($1 = false OR fs.is_active = true)
       ORDER BY 
         CASE 
           WHEN fs.common_name IN ('Rohu', 'Catla', 'Golden Mahseer', 'Striped Snakehead', 'Mrigal', 'Wallago') THEN 0 
           ELSE 1 
         END,
         fs.common_name ASC
       LIMIT $2`,
      [activeOnly, limit]
    );
    return defaultRes.rows;
  }

  // Multi-tier ranking search query
  // Priority:
  // 1. Exact match on common_name (100 pts)
  // 2. Exact match on scientific_name or local name (90 pts)
  // 3. Starts-with match on common_name (80 pts)
  // 4. Starts-with match on local name (70 pts)
  // 5. Starts-with match on scientific_name (65 pts)
  // 6. Contains match on common_name (50 pts)
  // 7. Contains match on local name / synonym (40 pts)
  // 8. Contains match on scientific_name (30 pts)
  // 9. Partial/fuzzy match (10 pts)

  const sql = `
    WITH ranked_species AS (
      SELECT 
        fs.*,
        (SELECT image_url FROM fish_species_images WHERE species_id = fs.species_id ORDER BY is_primary DESC, created_at ASC LIMIT 1) as primary_image,
        COALESCE(
          (SELECT json_agg(json_build_object('language', fsn.language, 'name', fsn.name, 'name_type', fsn.name_type))
           FROM fish_species_names fsn WHERE fsn.species_id = fs.species_id), '[]'::json
        ) as local_names,
        COALESCE(
          (SELECT json_agg(fss.synonym) FROM fish_species_synonyms fss WHERE fss.species_id = fs.species_id), '[]'::json
        ) as synonyms,
        (
          -- Tier 1: Exact common name match
          CASE WHEN LOWER(fs.common_name) = $1 THEN 100
          -- Tier 2: Exact local name or scientific name match
          WHEN LOWER(fs.scientific_name) = $1 THEN 95
          WHEN EXISTS (SELECT 1 FROM fish_species_names fsn WHERE fsn.species_id = fs.species_id AND LOWER(fsn.name) = $1) THEN 90
          -- Tier 3: Starts-with common name
          WHEN LOWER(fs.common_name) LIKE $2 THEN 80
          -- Tier 4: Starts-with local name
          WHEN EXISTS (SELECT 1 FROM fish_species_names fsn WHERE fsn.species_id = fs.species_id AND LOWER(fsn.name) LIKE $2) THEN 75
          -- Tier 5: Starts-with scientific name
          WHEN LOWER(fs.scientific_name) LIKE $2 THEN 65
          -- Tier 6: Contains common name
          WHEN LOWER(fs.common_name) LIKE $3 THEN 50
          -- Tier 7: Contains local name or synonym
          WHEN EXISTS (SELECT 1 FROM fish_species_names fsn WHERE fsn.species_id = fs.species_id AND LOWER(fsn.name) LIKE $3) THEN 45
          WHEN EXISTS (SELECT 1 FROM fish_species_synonyms fss WHERE fss.species_id = fs.species_id AND LOWER(fss.synonym) LIKE $3) THEN 40
          -- Tier 8: Contains scientific name
          WHEN LOWER(fs.scientific_name) LIKE $3 THEN 35
          -- Tier 9: Genus or family match
          WHEN LOWER(COALESCE(fs.genus, '')) LIKE $3 OR LOWER(COALESCE(fs.family, '')) LIKE $3 THEN 25
          ELSE 0 END
        ) as match_score
      FROM fish_species fs
      WHERE ($4 = false OR fs.is_active = true)
    )
    SELECT * FROM ranked_species
    WHERE match_score > 0
    ORDER BY match_score DESC, common_name ASC
    LIMIT $5
  `;

  const startsWithPattern = `${term}%`;
  const containsPattern = `%${term}%`;

  const res = await query<FishSpeciesRecord & { match_score: number }>(sql, [
    term,
    startsWithPattern,
    containsPattern,
    activeOnly,
    limit,
  ]);

  return res.rows;
}

export async function getSpeciesById(speciesId: string): Promise<FishSpeciesRecord | null> {
  const res = await query<FishSpeciesRecord>(
    `SELECT fs.*,
      (SELECT image_url FROM fish_species_images WHERE species_id = fs.species_id ORDER BY is_primary DESC, created_at ASC LIMIT 1) as primary_image
     FROM fish_species fs
     WHERE fs.species_id = $1 OR fs.id = $1`,
    [speciesId]
  );

  if (res.rows.length === 0) return null;
  const species = res.rows[0];

  // Fetch names
  const namesRes = await query<{ language: string; name: string; name_type: string }>(
    "SELECT language, name, name_type FROM fish_species_names WHERE species_id = $1",
    [species.species_id]
  );
  species.local_names = namesRes.rows;

  // Fetch synonyms
  const synRes = await query<{ synonym: string }>(
    "SELECT synonym FROM fish_species_synonyms WHERE species_id = $1",
    [species.species_id]
  );
  species.synonyms = synRes.rows.map((r) => r.synonym);

  // Fetch distribution
  const distRes = await query<{ state?: string; region?: string; basin?: string; notes?: string }>(
    "SELECT state, union_territory, region, basin, notes FROM fish_species_distribution WHERE species_id = $1",
    [species.species_id]
  );
  species.distribution = distRes.rows;

  // Fetch all images
  const imgRes = await query(
    `SELECT id, image_url, image_type, source, photographer, license, is_primary 
     FROM fish_species_images WHERE species_id = $1 ORDER BY is_primary DESC, created_at ASC`,
    [species.species_id]
  );
  (species as any).images = imgRes.rows;

  // Spots where reported
  const spotsRes = await query(
    `SELECT fs.id, fs.name, fs.slug, fs.water_body_type, fs.latitude, fs.longitude, fs.state, fs.district, fs.cover_image_url
     FROM fishing_spots fs
     INNER JOIN spot_species ss ON ss.spot_id = fs.id
     WHERE ss.species_id = $1 AND fs.status = 'approved'
     ORDER BY fs.name ASC`,
    [species.species_id]
  );
  (species as any).reported_spots = spotsRes.rows;

  return species;
}

export async function getAllSpeciesAdmin(options: {
  search?: string;
  isActive?: boolean;
  family?: string;
  limit?: number;
  offset?: number;
}) {
  const { search = "", isActive, family, limit = 50, offset = 0 } = options;
  const conditions: string[] = ["1=1"];
  const params: any[] = [];

  if (search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    conditions.push(
      `(LOWER(common_name) LIKE $${params.length} OR LOWER(scientific_name) LIKE $${params.length} OR species_id LIKE $${params.length})`
    );
  }

  if (isActive !== undefined) {
    params.push(isActive);
    conditions.push(`is_active = $${params.length}`);
  }

  if (family) {
    params.push(family);
    conditions.push(`family = $${params.length}`);
  }

  const whereClause = conditions.join(" AND ");

  const countRes = await query(`SELECT COUNT(*) as total FROM fish_species WHERE ${whereClause}`, params);
  const total = parseInt(countRes.rows[0]?.total || "0", 10);

  params.push(limit);
  const limitIndex = params.length;
  params.push(offset);
  const offsetIndex = params.length;

  const dataRes = await query(
    `SELECT fs.*,
      (SELECT image_url FROM fish_species_images WHERE species_id = fs.species_id ORDER BY is_primary DESC, created_at ASC LIMIT 1) as primary_image,
      (SELECT COUNT(*) FROM spot_species WHERE species_id = fs.species_id) as spots_count
     FROM fish_species fs
     WHERE ${whereClause}
     ORDER BY fs.common_name ASC
     LIMIT $${limitIndex} OFFSET $${offsetIndex}`,
    params
  );

  return {
    species: dataRes.rows,
    total,
    limit,
    offset,
  };
}

export async function toggleSpeciesActive(speciesId: string, isActive: boolean) {
  await query(
    "UPDATE fish_species SET is_active = $1, updated_at = NOW() WHERE species_id = $2 OR id = $2",
    [isActive, speciesId]
  );
}

export async function createSpecies(data: {
  species_id?: string;
  scientific_name: string;
  common_name: string;
  genus?: string;
  family?: string;
  order_name?: string;
  water_type?: string;
  habitat?: string;
  conservation_status?: string;
  identification_summary?: string;
  typical_size?: string;
  maximum_size?: string;
  fishing_relevance?: string;
  local_names?: Array<{ language: string; name: string; name_type: string }>;
  synonyms?: string[];
  distribution?: Array<{ state?: string; region?: string; basin?: string }>;
  image_url?: string;
}) {
  const id = `spec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const speciesId = data.species_id || `FISH-IN-${Date.now().toString().slice(-6)}`;

  await query(
    `INSERT INTO fish_species (
      id, species_id, scientific_name, common_name, genus, family, order_name,
      water_type, habitat, conservation_status, identification_summary,
      typical_size, maximum_size, fishing_relevance, is_active, created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, true, NOW(), NOW())`,
    [
      id,
      speciesId,
      data.scientific_name,
      data.common_name,
      data.genus || null,
      data.family || null,
      data.order_name || null,
      data.water_type || "Freshwater",
      data.habitat || null,
      data.conservation_status || "Least Concern (LC)",
      data.identification_summary || null,
      data.typical_size || null,
      data.maximum_size || null,
      data.fishing_relevance || "Sport & Food",
    ]
  );

  if (data.local_names && data.local_names.length > 0) {
    for (const ln of data.local_names) {
      if (ln.name && ln.name.trim()) {
        await query(
          "INSERT INTO fish_species_names (id, species_id, language, name, name_type) VALUES ($1, $2, $3, $4, $5)",
          [`name_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, speciesId, ln.language, ln.name.trim(), ln.name_type || "local"]
        );
      }
    }
  }

  if (data.synonyms && data.synonyms.length > 0) {
    for (const syn of data.synonyms) {
      if (syn && syn.trim()) {
        await query(
          "INSERT INTO fish_species_synonyms (id, species_id, synonym) VALUES ($1, $2, $3)",
          [`syn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, speciesId, syn.trim()]
        );
      }
    }
  }

  if (data.image_url) {
    await query(
      "INSERT INTO fish_species_images (id, species_id, image_url, is_primary) VALUES ($1, $2, $3, true)",
      [`img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, speciesId, data.image_url]
    );
  }

  return { id, speciesId };
}

export async function updateSpecies(speciesId: string, data: Partial<FishSpeciesRecord>) {
  const fields: string[] = [];
  const params: any[] = [];

  const allowedFields = [
    "scientific_name",
    "common_name",
    "genus",
    "family",
    "order_name",
    "water_type",
    "habitat",
    "preferred_habitat",
    "native_status",
    "endemic_status",
    "invasive_status",
    "conservation_status",
    "identification_summary",
    "typical_size",
    "maximum_size",
    "fishing_relevance",
    "is_active",
  ];

  for (const field of allowedFields) {
    if (field in data) {
      params.push((data as any)[field]);
      fields.push(`${field} = $${params.length}`);
    }
  }

  if (fields.length > 0) {
    params.push(speciesId);
    fields.push("updated_at = NOW()");
    await query(
      `UPDATE fish_species SET ${fields.join(", ")} WHERE species_id = $${params.length} OR id = $${params.length}`,
      params
    );
  }
}
