// Imports real per-species photos into fish_species_images.
// Reads scripts/fish-images-manifest.json (built by download-fish-images.mjs).
// For each species with a real photo: removes any generic Unsplash rows for
// that species and inserts the local photo as primary (idempotent).
// Run: node scripts/import-fish-images.mjs   (from the project root)
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { PGlite } from "@electric-sql/pglite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const manifestPath = path.join(__dirname, "fish-images-manifest.json");
if (!fs.existsSync(manifestPath)) {
  console.error("Manifest not found:", manifestPath);
  process.exit(1);
}
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
const ids = Object.keys(manifest);
console.log("manifest entries:", ids.length);

const db = new PGlite(path.join(ROOT, "data", "pgdata"));
await db.waitReady;

// Prune: remove local-photo rows for species no longer in the manifest
// (e.g. a candidate that turned out to be an old illustration, not a photo).
const manifestIds = ids.map((id) => `'${id.replace(/'/g, "''")}'`).join(",");
const pruned = await db.query(
  `DELETE FROM fish_species_images WHERE image_url LIKE '/images/fish/%' AND species_id NOT IN (${manifestIds || "''"}) RETURNING species_id`
);
if (pruned.rows.length) console.log("pruned stale local-photo rows:", pruned.rows.length);

let inserted = 0, skipped = 0;
for (const sid of ids) {
  const m = manifest[sid];
  // Remove generic Unsplash rows for this species (keep any other real rows out of scope)
  await db.query("DELETE FROM fish_species_images WHERE species_id = $1 AND image_url LIKE '%unsplash%'", [sid]);
  // Insert the real photo as primary; upsert so re-runs are safe even if the
  // image file changed (e.g. jpg -> png) for the same species.
  await db.query(
    `INSERT INTO fish_species_images (id, species_id, image_url, image_type, source, photographer, license, is_primary)
     VALUES ($1, $2, $3, 'photo', $4, $5, $6, true)
     ON CONFLICT (id) DO UPDATE SET image_url = EXCLUDED.image_url, source = EXCLUDED.source,
       photographer = EXCLUDED.photographer, license = EXCLUDED.license, is_primary = true`,
    [`img_${sid}_real`, sid, m.local, m.source || "Wikimedia Commons", m.artist || null, m.license || null]
  );
  inserted++;
}

const total = await db.query("SELECT COUNT(DISTINCT species_id) AS n FROM fish_species_images");
const withLocal = await db.query("SELECT COUNT(DISTINCT species_id) AS n FROM fish_species_images WHERE image_url LIKE '/images/fish/%'");
console.log("inserted:", inserted, "already present:", skipped);
console.log("species with any image row:", total.rows[0].n, "| species with real local photo:", withLocal.rows[0].n);
await db.close();
