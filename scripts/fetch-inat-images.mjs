// Third-tier photo source: iNaturalist (CC-licensed real photos).
// Reads species-list.json + wiki-images.json + commons-images.json,
// queries the iNaturalist taxa API for the remaining misses and writes
// scripts/inat-images.json: species_id -> {thumb, page, file, artist, license}.
import fs from "fs";
const UA = { "User-Agent": "FishMapIndia/1.0 (https://fishmap.bagdeenterprises.in; contact ranjeet@bagdeenterprises.in)" };
const species = JSON.parse(fs.readFileSync("scripts/species-list.json", "utf-8"));
const wiki = JSON.parse(fs.readFileSync("scripts/wiki-images.json", "utf-8"));
const commons = fs.existsSync("scripts/commons-images.json")
  ? JSON.parse(fs.readFileSync("scripts/commons-images.json", "utf-8"))
  : {};
const misses = species.filter(s => !wiki[s.species_id] && !commons[s.species_id]);
console.log("misses to try on iNaturalist:", misses.length);

const LICENSE_RANK = { "cc0": 0, "cc-by": 1, "cc-by-sa": 2, "cc-by-nc": 3, "cc-by-nc-sa": 4, "cc-by-nd": 5, "cc-by-nc-nd": 6 };

async function inatSearch(term) {
  const url = "https://api.inaturalist.org/v1/taxa?q=" + encodeURIComponent(term) +
    "&rank=species&per_page=5&only_id=false";
  const res = await fetch(url, { headers: UA });
  if (!res.ok) return null;
  const data = await res.json();
  const cands = [];
  for (const t of data.results || []) {
    if (!t.name || t.name.toLowerCase() !== term.toLowerCase()) continue; // exact scientific name only
    const photo = t.default_photo;
    if (!photo || !photo.medium_url) continue;
    const lic = (photo.license_code || "").toLowerCase();
    if (!lic.startsWith("cc")) continue;
    cands.push({
      thumb: photo.medium_url,
      page: photo.url || `https://www.inaturalist.org/taxa/${t.id}`,
      file: photo.url ? photo.url.split("/").pop() : "",
      artist: (photo.attribution || "").replace(/^\(c\)\s*/i, "").trim().slice(0, 120),
      license: photo.license_code || "",
      _rank: LICENSE_RANK[lic] ?? 9,
    });
  }
  cands.sort((a, b) => a._rank - b._rank);
  if (!cands.length) return null;
  const { _rank, ...hit } = cands[0];
  return hit;
}

const results = {};
let tried = 0;
for (const s of misses) {
  let hit = await inatSearch(s.scientific_name);
  if (!hit && s.common_name) hit = await inatSearch(s.common_name);
  if (hit) results[s.species_id] = hit;
  tried++;
  if (tried % 20 === 0) console.log(`tried ${tried}/${misses.length}, hits ${Object.keys(results).length}`);
  await new Promise(r => setTimeout(r, 700)); // stay well under iNaturalist rate limits
}
fs.writeFileSync("scripts/inat-images.json", JSON.stringify(results, null, 1));
console.log("INAT HITS:", Object.keys(results).length, "of", misses.length);
