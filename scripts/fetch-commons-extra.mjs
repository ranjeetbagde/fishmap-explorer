// Targeted Commons search for species whose wiki hit turned out to be an old
// illustration (scripts/illus-dropped.json). Appends to commons-images.json.
import fs from "fs";
const UA = { "User-Agent": "FishMapIndia/1.0 (https://fishmap.bagdeenterprises.in; contact ranjeet@bagdeenterprises.in)" };
const species = JSON.parse(fs.readFileSync("scripts/species-list.json", "utf-8"));
const dropped = JSON.parse(fs.readFileSync("scripts/illus-dropped.json", "utf-8"));
const commons = JSON.parse(fs.readFileSync("scripts/commons-images.json", "utf-8"));
const BAD = /(map|range|distribution|locator|diagram|habitat|chart|phylogen|taxonomy|scale|anatomy|larva|egg|illustration|drawing|engraving|plate|bleeker|day|fig\.|sketch|painting|hamilton|buchanan|jerdon|gunther)/i;
const targets = species.filter(s => dropped.includes(s.species_id));
console.log("targets:", targets.length);
async function commonsSearch(term) {
  const url = "https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=" +
    encodeURIComponent(term) + "&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url|extmetadata|mime|mediatype&iiurlwidth=600";
  const res = await fetch(url, { headers: UA });
  const data = await res.json();
  const pages = Object.values(data.query?.pages || {});
  const scored = pages.map(p => {
    const title = (p.title || "").replace(/^File:/, "");
    const ii = p.imageinfo?.[0];
    let score = 0;
    if (title.toLowerCase().includes(term.toLowerCase())) score += 10;
    if (ii && ii.thumbwidth >= 400 && ii.thumbheight >= 200) score += 5;
    return { title, ii, score };
  }).sort((a, b) => b.score - a.score);
  for (const { title, ii } of scored) {
    if (BAD.test(title.replace(/_/g, " "))) continue;
    if (/\.svg$/i.test(title)) continue;
    if (!ii || !ii.thumburl) continue;
    const mime = (ii.mime || "").toLowerCase();
    if (mime && !mime.startsWith("image/jpeg") && !mime.startsWith("image/png") && !mime.startsWith("image/webp")) continue;
    if (!/\.(jpe?g|png|webp)$/i.test(title) && mime === "") continue;
    const em = ii.extmetadata || {};
    return { thumb: ii.thumburl.split("?")[0], page: ii.descriptionurl || "", file: title,
      artist: (em.Artist?.value || "").replace(/<[^>]+>/g, "").trim().slice(0, 120), license: em.LicenseShortName?.value || "" };
  }
  return null;
}
let hits = 0;
for (const s of targets) {
  let hit = await commonsSearch(s.scientific_name);
  if (!hit) hit = await commonsSearch(s.common_name);
  if (hit) { commons[s.species_id] = hit; hits++; }
  await new Promise(r => setTimeout(r, 120));
}
fs.writeFileSync("scripts/commons-images.json", JSON.stringify(commons, null, 1));
console.log("EXTRA COMMONS HITS:", hits, "of", targets.length);
