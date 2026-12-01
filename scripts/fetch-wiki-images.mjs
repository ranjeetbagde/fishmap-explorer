import fs from "fs";
const UA = { "User-Agent": "FishMapIndia/1.0 (https://fishmap.bagdeenterprises.in; contact ranjeet@bagdeenterprises.in)" };
const species = JSON.parse(fs.readFileSync("scripts/species-list.json", "utf-8"));
const BAD = /(map|range|distribution|locator|diagram|habitat|chart|phylogen|taxonomy)/i;
const results = {};
const BATCH = 50;
for (let i = 0; i < species.length; i += BATCH) {
  const batch = species.slice(i, i + BATCH);
  const titles = batch.map(s => s.scientific_name).join("|");
  const url = "https://en.wikipedia.org/w/api.php?action=query&format=json&prop=pageimages&piprop=thumbnail&pithumbsize=600&redirects=1&titles=" + encodeURIComponent(titles);
  const res = await fetch(url, { headers: UA });
  const data = await res.json();
  const pages = Object.values(data.query?.pages || {});
  const byTitle = {};
  for (const p of pages) byTitle[p.title.toLowerCase()] = p;
  const redir = {};
  for (const r of data.query?.redirects || []) redir[r.from.toLowerCase()] = r.to.toLowerCase();
  for (const s of batch) {
    let key = s.scientific_name.toLowerCase();
    if (redir[key]) key = redir[key];
    const p = byTitle[key];
    if (p && p.thumbnail && p.thumbnail.source) {
      const clean = p.thumbnail.source.split("?")[0];
      const fname = decodeURIComponent(clean.split("/").pop() || "");
      if (BAD.test(fname)) continue;
      if (/\.svg\//i.test(clean)) continue;
      results[s.species_id] = {
        thumb: clean,
        page: "https://en.wikipedia.org/wiki/" + encodeURIComponent(p.title.replace(/ /g, "_")),
        file: fname,
        width: p.thumbnail.width, height: p.thumbnail.height,
      };
    }
  }
  console.log(`batch ${i / BATCH + 1}/${Math.ceil(species.length / BATCH)}: cumulative hits ${Object.keys(results).length}`);
  await new Promise(r => setTimeout(r, 200));
}
fs.writeFileSync("scripts/wiki-images.json", JSON.stringify(results, null, 1));
console.log("WIKI HITS:", Object.keys(results).length, "of", species.length);
