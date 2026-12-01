import fs from "fs";
const UA = { "User-Agent": "FishMapIndia/1.0 (https://fishmap.bagdeenterprises.in; contact ranjeet@bagdeenterprises.in)" };
const species = JSON.parse(fs.readFileSync("scripts/species-list.json", "utf-8"));
const wiki = JSON.parse(fs.readFileSync("scripts/wiki-images.json", "utf-8"));
// Skip maps/diagrams AND old book illustrations (Francis Day plates, Bleeker etc.) - user wants real photos.
const BAD = /(map|range|distribution|locator|diagram|habitat|chart|phylogen|taxonomy|scale|anatomy|larva|egg|illustration|drawing|engraving|plate|bleeker|\bday\b|fig\.|sketch|painting)/i;
const misses = species.filter(s => !wiki[s.species_id]);
console.log("misses to try on Commons:", misses.length);

async function commonsSearch(term) {
  const url = "https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=" +
    encodeURIComponent(term) + "&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url|extmetadata|mime|mediatype&iiurlwidth=600";
  const res = await fetch(url, { headers: UA });
  const data = await res.json();
  const pages = Object.values(data.query?.pages || {});
  // Prefer a file whose title contains the search term (scientific name)
  const scored = pages.map(p => {
    const title = (p.title || "").replace(/^File:/, "");
    const ii = p.imageinfo?.[0];
    let score = 0;
    if (title.toLowerCase().includes(term.toLowerCase())) score += 10;
    if (ii && ii.thumbwidth >= 400 && ii.thumbheight >= 200) score += 5;
    return { p, title, ii, score };
  }).sort((a, b) => b.score - a.score);
  for (const { title, ii } of scored) {
    if (BAD.test(title)) continue;
    if (/\.svg$/i.test(title)) continue;
    if (!ii || !ii.thumburl) continue;
    const mime = (ii.mime || "").toLowerCase();
    if (mime && !mime.startsWith("image/jpeg") && !mime.startsWith("image/png") && !mime.startsWith("image/webp")) continue;
    if (!/\.(jpe?g|png|webp)$/i.test(title) && mime === "") continue;
    const em = ii.extmetadata || {};
    const artist = em.Artist?.value?.replace(/<[^>]+>/g, "").trim().slice(0, 120) || "";
    const lic = em.LicenseShortName?.value || "";
    return {
      thumb: ii.thumburl.split("?")[0],
      page: ii.descriptionurl || ("https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(title.replace(/ /g, "_"))),
      file: title, artist, license: lic,
    };
  }
  return null;
}

const results = {};
let tried = 0;
for (const s of misses) {
  let hit = await commonsSearch(s.scientific_name);
  if (!hit) hit = await commonsSearch(s.common_name);
  if (hit) results[s.species_id] = hit;
  tried++;
  if (tried % 20 === 0) console.log(`tried ${tried}/${misses.length}, hits ${Object.keys(results).length}`);
  await new Promise(r => setTimeout(r, 120));
}
fs.writeFileSync("scripts/commons-images.json", JSON.stringify(results, null, 1));
console.log("COMMONS HITS:", Object.keys(results).length, "of", misses.length);
