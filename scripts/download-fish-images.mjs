// Downloads real per-species photos (Wikimedia Commons / Wikipedia thumbs)
// into public/images/fish/<species_id>.<ext> and builds:
//   - scripts/fish-images-manifest.json (DB import input)
//   - src/lib/fish-image-attribution.json (credit lookup for the UI)
// Sources: scripts/wiki-images.json (Wikipedia pageimages) then
// scripts/commons-images.json (Commons search fallback).
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT_DIR = path.join(ROOT, "public", "images", "fish");
fs.mkdirSync(OUT_DIR, { recursive: true });

const UA = { "User-Agent": "FishMapIndia/1.0 (https://fishmap.bagdeenterprises.in; contact ranjeet@bagdeenterprises.in)" };
const species = JSON.parse(fs.readFileSync(path.join(__dirname, "species-list.json"), "utf-8"));
const wiki = JSON.parse(fs.readFileSync(path.join(__dirname, "wiki-images.json"), "utf-8"));
const commons = fs.existsSync(path.join(__dirname, "commons-images.json"))
  ? JSON.parse(fs.readFileSync(path.join(__dirname, "commons-images.json"), "utf-8"))
  : {};
const inat = fs.existsSync(path.join(__dirname, "inat-images.json"))
  ? JSON.parse(fs.readFileSync(path.join(__dirname, "inat-images.json"), "utf-8"))
  : {};

const merged = {};
for (const s of species) {
  const hit = wiki[s.species_id] || commons[s.species_id] || inat[s.species_id];
  if (!hit) continue;
  const source = wiki[s.species_id] ? "Wikimedia Commons"
    : commons[s.species_id] ? "Wikimedia Commons" : "iNaturalist";
  merged[s.species_id] = { ...hit, _source: source };
}
console.log("species with a photo candidate:", Object.keys(merged).length, "of", species.length);

function extFrom(url) {
  const clean = url.split("?")[0];
  const m = clean.match(/\.(jpe?g|png|webp)$/i);
  return m ? m[1].toLowerCase().replace("jpeg", "jpg") : "jpg";
}

function isImage(buf) {
  if (buf.length < 12) return false;
  if (buf[0] === 0xff && buf[1] === 0xd8) return true; // jpeg
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true; // png
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return true;
  return false;
}

const manifest = {};
const attribution = {};
const ids = Object.keys(merged);
let ok = 0, failed = [];
const CONC = 5;
for (let i = 0; i < ids.length; i += CONC) {
  const batch = ids.slice(i, i + CONC);
  await Promise.all(batch.map(async (sid) => {
    const hit = merged[sid];
    const ext = extFrom(hit.thumb);
    const fname = `${sid}.${ext}`;
    const dest = path.join(OUT_DIR, fname);
    // Resume: skip files already downloaded and valid (service may have restarted mid-run)
    if (fs.existsSync(dest)) {
      try {
        const existing = fs.readFileSync(dest);
        if (isImage(existing) && existing.length > 5000) {
          const local0 = `/images/fish/${fname}`;
          manifest[sid] = {
            local: local0,
            source: hit._source || "Wikimedia Commons",
            page: hit.page || "",
            artist: (hit.artist || "").replace(/<[^>]+>/g, "").trim(),
            license: hit.license || "",
            file: hit.file || "",
          };
          attribution[sid] = { page: hit.page || "", artist: manifest[sid].artist, license: hit.license || "" };
          ok++;
          return;
        }
      } catch { /* fall through and re-download */ }
    }
    try {
      const res = await fetch(hit.thumb, { headers: UA });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (!isImage(buf)) throw new Error("not an image");
      fs.writeFileSync(dest, buf);
      const local = `/images/fish/${fname}`;
      manifest[sid] = {
        local,
        source: hit._source || "Wikimedia Commons",
        page: hit.page || "",
        artist: (hit.artist || "").replace(/<[^>]+>/g, "").trim(),
        license: hit.license || "",
        file: hit.file || "",
      };
      attribution[sid] = { page: hit.page || "", artist: manifest[sid].artist, license: hit.license || "" };
      ok++;
    } catch (e) {
      failed.push({ sid, err: String(e.message || e) });
    }
  }));
  if ((i / CONC) % 10 === 0) console.log(`downloaded ${ok}/${ids.length} (failed ${failed.length})`);
}

fs.writeFileSync(path.join(__dirname, "fish-images-manifest.json"), JSON.stringify(manifest, null, 1));
fs.writeFileSync(path.join(ROOT, "src", "lib", "fish-image-attribution.json"), JSON.stringify(attribution, null, 1));
console.log("DOWNLOADED OK:", ok, "FAILED:", failed.length);
if (failed.length) console.log("failed:", JSON.stringify(failed.slice(0, 20), null, 1));
const totalBytes = Object.keys(manifest).reduce((a, sid) => a + fs.statSync(path.join(OUT_DIR, `${sid}.${extFrom(merged[sid].thumb)}`)).size, 0);
console.log("total image bytes:", (totalBytes / 1024 / 1024).toFixed(1), "MB");
