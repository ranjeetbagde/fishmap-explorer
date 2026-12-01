// Recovery pass for the 124 bad fish images found by the visual sweep
// (engravings, illustrations, stamps, shields, wrong subjects).
// For each bad species: Commons search (strict filters) -> iNaturalist taxon photo.
// Candidates are SAVED ONLY; a human visually verifies them before any manifest change.
// Run: node scripts/recover-fish-images.mjs   (from the project root)
import fs from "fs";
const UA = { "User-Agent": "FishMapIndia/1.0 (https://fishmap.bagdeenterprises.in; contact ranjeet@bagdeenterprises.in)" };
const bad = JSON.parse(fs.readFileSync("/tmp/fish-sweep/bad-list.json", "utf-8"));

const BAD_TITLE = /(map|range|distribution|locator|diagram|habitat|chart|phylogen|taxonomy|anatomy|larva|egg|illustration|drawing|engraving|plate|bleeker|\bday\b|fig\.|sketch|painting|watercol|lithograph|woodcut|stamp|escudo|coat.?of.?arms|herald|shield|crest|armorial|fossil|skeleton|logo|poster|book|portrait|temple|street|moth|compass|\brod\b)/i;
const BAD_ARTIST = /(francis day|day, francis|bleeker|bloch|hamilton|buchanan)/i;

async function commonsSearch(term) {
  const url = "https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=" +
    encodeURIComponent(term) + "&gsrnamespace=6&gsrlimit=10&prop=imageinfo&iiprop=url|extmetadata|mime|mediatype&iiurlwidth=600";
  const res = await fetch(url, { headers: UA });
  const data = await res.json();
  const pages = Object.values(data.query?.pages || {});
  const scored = pages.map(p => {
    const title = (p.title || "").replace(/^File:/, "");
    const ii = p.imageinfo?.[0];
    let score = 0;
    if (title.toLowerCase().includes(term.toLowerCase())) score += 10;
    if (ii && ii.thumbwidth >= 400 && ii.thumbheight >= 200) score += 5;
    return { p, title, ii, score };
  }).sort((a, b) => b.score - a.score);
  for (const { title, ii } of scored) {
    if (BAD_TITLE.test(title)) continue;
    if (/\.svg$/i.test(title)) continue;
    if (!ii || !ii.thumburl) continue;
    const mime = (ii.mime || "").toLowerCase();
    if (mime && !mime.startsWith("image/jpeg") && !mime.startsWith("image/png") && !mime.startsWith("image/webp")) continue;
    const em = ii.extmetadata || {};
    const artist = (em.Artist?.value || "").replace(/<[^>]+>/g, "").trim();
    if (BAD_ARTIST.test(artist)) continue;
    const lic = em.LicenseShortName?.value || "";
    return {
      source: "Wikimedia Commons",
      thumb: ii.thumburl.split("?")[0],
      page: ii.descriptionurl || ("https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(title.replace(/ /g, "_"))),
      file: title, artist: artist.slice(0, 120), license: lic,
    };
  }
  return null;
}

async function inatPhoto(scientific) {
  const url = "https://api.inaturalist.org/v1/taxa?q=" + encodeURIComponent(scientific) + "&rank=species&per_page=5";
  const res = await fetch(url, { headers: UA });
  const data = await res.json();
  for (const t of data.results || []) {
    if ((t.name || "").toLowerCase() !== scientific.toLowerCase()) continue;
    if (t.iconic_taxon_name && t.iconic_taxon_name !== "Actinopterygii") continue;
    const ph = t.default_photo;
    if (ph && ph.medium_url) {
      return {
        source: "iNaturalist",
        thumb: ph.medium_url,
        page: "https://www.inaturalist.org/taxa/" + t.id,
        file: "inat-" + t.id + ".jpg",
        artist: ph.attribution || "", license: ph.license_code || "",
      };
    }
  }
  return null;
}

const results = {};
let commonsHits = 0, inatHits = 0;
for (let i = 0; i < bad.length; i++) {
  const s = bad[i];
  let hit = await commonsSearch(s.scientific_name);
  if (!hit) hit = await commonsSearch(s.common_name);
  if (hit) { results[s.species_id] = { ...hit, via: "commons" }; commonsHits++; }
  else {
    const ip = await inatPhoto(s.scientific_name);
    if (ip) { results[s.species_id] = { ...ip, via: "inat" }; inatHits++; }
  }
  if ((i + 1) % 20 === 0) console.log(`tried ${i + 1}/${bad.length}, candidates ${Object.keys(results).length}`);
  await new Promise(r => setTimeout(r, 150));
}
fs.writeFileSync("scripts/recovery-candidates.json", JSON.stringify(results, null, 1));
console.log("CANDIDATES:", Object.keys(results).length, "of", bad.length, "| commons:", commonsHits, "| inat:", inatHits);
