import fs from "fs";
const UA = { "User-Agent": "FishMapIndia/1.0 (https://fishmap.bagdeenterprises.in; contact ranjeet@bagdeenterprises.in)" };
const wiki = JSON.parse(fs.readFileSync("scripts/wiki-images.json", "utf-8"));
const ids = Object.keys(wiki);
// Original filename is embedded in the thumb URL: /commons/thumb/<h>/<hh>/<OriginalName>/960px-...
function origName(thumb) {
  const m = thumb.split("?")[0].match(/\/commons\/thumb\/[0-9a-f]\/[0-9a-f]{2}\/(.+?)\/\d+px-/);
  return m ? decodeURIComponent(m[1]) : null;
}
const byFile = {};
for (const sid of ids) {
  const name = origName(wiki[sid].thumb);
  if (name) byFile[name] = sid;
}
console.log("files to look up:", Object.keys(byFile).length);
const files = Object.keys(byFile);
for (let i = 0; i < files.length; i += 50) {
  const batch = files.slice(i, i + 50);
  const url = "https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&titles=" +
    encodeURIComponent(batch.map(f => "File:" + f).join("|"));
  const res = await fetch(url, { headers: UA });
  const data = await res.json();
  for (const p of Object.values(data.query?.pages || {})) {
    const title = (p.title || "").replace(/^File:/, "");
    const sid = byFile[title] || byFile[title.replace(/ /g, "_")];
    if (!sid) continue;
    const ii = p.imageinfo?.[0];
    if (!ii) continue;
    const em = ii.extmetadata || {};
    wiki[sid].page = ii.descriptionurl || wiki[sid].page;
    wiki[sid].file = title;
    wiki[sid].artist = (em.Artist?.value || "").replace(/<[^>]+>/g, "").trim().slice(0, 120);
    wiki[sid].license = em.LicenseShortName?.value || "";
  }
  console.log(`batch ${i / 50 + 1}/${Math.ceil(files.length / 50)} done`);
  await new Promise(r => setTimeout(r, 200));
}
fs.writeFileSync("scripts/wiki-images.json", JSON.stringify(wiki, null, 1));
const withArtist = Object.values(wiki).filter(w => w.artist).length;
const withLic = Object.values(wiki).filter(w => w.license).length;
console.log("wiki entries with artist:", withArtist, "| with license:", withLic, "of", ids.length);
