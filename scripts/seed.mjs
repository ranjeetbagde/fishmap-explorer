import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

// Load .env.local (no dotenv dependency): KEY=VALUE lines only, existing env wins.
const envLocalPath = path.resolve(process.cwd(), ".env.local");
const envLocalText = fs.existsSync(envLocalPath) ? fs.readFileSync(envLocalPath, "utf8") : "";
for (const line of envLocalText.split("\n")) {
  const t = line.trim();
  if (!t || t.startsWith("#")) continue;
  const eq = t.indexOf("=");
  if (eq === -1) continue;
  const k = t.slice(0, eq).trim();
  const v = t.slice(eq + 1).trim().replace(/^"(.*)"$/, "$1").replace(/^'(.*)'$/, "$1");
  if (k && !(k in process.env)) process.env[k] = v;
}

const isExternal = Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);

async function getClient() {
  if (isExternal) {
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
    return {
      type: "pg",
      query: (sql, params) => pool.query(sql, params),
      exec: (sql) => pool.query(sql),
      close: () => pool.end(),
    };
  } else {
    const dataDir = path.resolve(process.cwd(), "data", "pgdata");
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const pglite = new PGlite(dataDir);
    await pglite.waitReady;
    return {
      type: "pglite",
      query: (sql, params) => pglite.query(sql, params),
      exec: (sql) => pglite.exec(sql),
      close: () => Promise.resolve(),
    };
  }
}

// Simple RFC 4180 CSV parser
function parseCSV(content) {
  const lines = [];
  let currentLine = [];
  let currentField = "";
  let insideQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const char = content[i];
    const nextChar = content[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentField += '"';
        i++; // skip escaped quote
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      currentLine.push(currentField);
      currentField = "";
    } else if ((char === '\r' || char === '\n') && !insideQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++;
      }
      currentLine.push(currentField);
      currentField = "";
      if (currentLine.length > 1 || (currentLine.length === 1 && currentLine[0].trim().length > 0)) {
        lines.push(currentLine);
      }
      currentLine = [];
    } else {
      currentField += char;
    }
  }

  if (currentField.length > 0 || currentLine.length > 0) {
    currentLine.push(currentField);
    lines.push(currentLine);
  }

  return lines;
}

// Curated verified Indian regional names for high-profile game & food fish
const ENRICHMENTS = {
  "FISH-FW-000181": { // Labeo rohita - Rohu
    names: [
      { language: "Hindi", name: "रोहू", name_type: "local" },
      { language: "Hindi", name: "Rohu", name_type: "common" },
      { language: "Bengali", name: "রুই", name_type: "local" },
      { language: "Bengali", name: "Rui", name_type: "alternate" },
      { language: "Odia", name: "Rohi", name_type: "local" },
      { language: "Odia", name: "ରୋହୀ", name_type: "local" },
      { language: "Telugu", name: "Bocha", name_type: "local" },
      { language: "Telugu", name: "Rohu", name_type: "alternate" },
      { language: "Tamil", name: "Rohu", name_type: "local" },
      { language: "Tamil", name: "Kendai", name_type: "alternate" },
      { language: "Marathi", name: "Rohu", name_type: "local" },
      { language: "Assamese", name: "Rahu", name_type: "local" },
      { language: "Punjabi", name: "Rohu", name_type: "local" },
    ],
    synonyms: ["Cyprinus rohita", "Labeo rohita"],
    distribution: [
      { state: "Madhya Pradesh", basin: "Narmada, Wainganga", region: "Central India" },
      { state: "West Bengal", basin: "Ganges, Hooghly", region: "East India" },
      { state: "Uttar Pradesh", basin: "Ganges, Yamuna", region: "North India" },
      { state: "Bihar", basin: "Ganges", region: "East India" },
      { state: "Odisha", basin: "Mahanadi", region: "East India" },
      { state: "Assam", basin: "Brahmaputra", region: "North-East India" },
      { state: "Andhra Pradesh", basin: "Godavari, Krishna", region: "South India" },
    ],
    typical_size: "40 - 75 cm (2 - 5 kg)",
    maximum_size: "100 cm (45 kg)",
    fishing_relevance: "Major Commercial & Sport Carp",
    conservation_status: "Least Concern (LC)",
    identification_summary: "Elongated body, brownish on back with silvery sides. Moderately arched snout with distinct fringed lower lip and short pair of barbels.",
    image_url: "https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=1200&q=80",
  },
  "FISH-FW-000107": { // Catla catla
    names: [
      { language: "Hindi", name: "कतला", name_type: "local" },
      { language: "Hindi", name: "Katla", name_type: "common" },
      { language: "Hindi", name: "Bhakur", name_type: "alternate" },
      { language: "Bengali", name: "কাতলা", name_type: "local" },
      { language: "Bengali", name: "Katol", name_type: "local" },
      { language: "Odia", name: "Bhakura", name_type: "local" },
      { language: "Telugu", name: "Botche", name_type: "local" },
      { language: "Tamil", name: "Thoppa meen", name_type: "local" },
      { language: "Malayalam", name: "Karunthalayan", name_type: "local" },
      { language: "Assamese", name: "Bhakua", name_type: "local" },
    ],
    synonyms: ["Cyprinus catla", "Gibelion catla"],
    distribution: [
      { state: "West Bengal", basin: "Ganges", region: "East India" },
      { state: "Odisha", basin: "Mahanadi", region: "East India" },
      { state: "Uttar Pradesh", basin: "Ganges, Yamuna", region: "North India" },
      { state: "Karnataka", basin: "Krishna, Cauvery", region: "South India" },
      { state: "Madhya Pradesh", basin: "Chambal, Narmada", region: "Central India" },
    ],
    typical_size: "60 - 90 cm (5 - 15 kg)",
    maximum_size: "182 cm (38 kg)",
    fishing_relevance: "High-value Game & Food Carp",
    conservation_status: "Least Concern (LC)",
    identification_summary: "Deep body with a remarkably large head and upturned prominent mouth with protruding lower jaw. Surface and midwater feeder.",
    image_url: "https://images.unsplash.com/photo-1524704654690-b56c05c78a00?auto=format&fit=crop&w=1200&q=80",
  },
  "FISH-FW-000139": { // Channa striata - Striped snakehead Murrel
    names: [
      { language: "Hindi", name: "मुर्रेल", name_type: "common" },
      { language: "Hindi", name: "Saul", name_type: "local" },
      { language: "Bengali", name: "শোল", name_type: "local" },
      { language: "Bengali", name: "Shol", name_type: "local" },
      { language: "Tamil", name: "விரால்", name_type: "local" },
      { language: "Tamil", name: "Viral meen", name_type: "local" },
      { language: "Telugu", name: "Korrameenu", name_type: "local" },
      { language: "Malayalam", name: "Varal", name_type: "local" },
      { language: "Kannada", name: "Viral", name_type: "local" },
      { language: "Odia", name: "Seula", name_type: "local" },
      { language: "Assamese", name: "Xol", name_type: "local" },
    ],
    synonyms: ["Ophicephalus striatus"],
    distribution: [
      { state: "All India", basin: "Major river basins and wetlands", region: "Pan-India" },
    ],
    typical_size: "30 - 60 cm (1 - 3 kg)",
    maximum_size: "100 cm (6 kg)",
    fishing_relevance: "Top Predator Sport & Food Fish",
    conservation_status: "Least Concern (LC)",
    identification_summary: "Cylindrical body with snake-like head, dark olive above with chevron bars on flank. Aggressive ambush predator targeting lures and live bait.",
    image_url: "https://images.unsplash.com/photo-1534043464124-3be32fe000c9?auto=format&fit=crop&w=1200&q=80",
  },
  "FISH-FW-000018": { // Anabas testudineus - Climbing perch
    names: [
      { language: "Hindi", name: "Koi", name_type: "local" },
      { language: "Hindi", name: "Kabai", name_type: "local" },
      { language: "Bengali", name: "কৈ", name_type: "local" },
      { language: "Bengali", name: "Koi", name_type: "common" },
      { language: "Odia", name: "Kau", name_type: "local" },
      { language: "Tamil", name: "Senal", name_type: "local" },
    ],
    synonyms: ["Perca scandens"],
    typical_size: "12 - 20 cm",
    maximum_size: "25 cm",
    fishing_relevance: "Traditional Pond & Wetland Fish",
    conservation_status: "Least Concern (LC)",
    image_url: "https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=1200&q=80",
  },
  "FISH-FW-000373": { // Sperata seenghala / Mystus seenghala - Giant river catfish
    names: [
      { language: "Hindi", name: "Tengra", name_type: "local" },
      { language: "Hindi", name: "Seenghala", name_type: "common" },
      { language: "Bengali", name: "Aar", name_type: "local" },
      { language: "Punjabi", name: "Singhari", name_type: "local" },
    ],
    typical_size: "50 - 90 cm (4 - 12 kg)",
    maximum_size: "150 cm (30 kg)",
    fishing_relevance: "Prized River Game Catfish",
    conservation_status: "Least Concern (LC)",
    image_url: "https://images.unsplash.com/photo-1535591273668-578e31182c4f?auto=format&fit=crop&w=1200&q=80",
  },
};

// Key species to add if not in starter CSV (e.g. Golden Mahseer Tor putitora, Wallago attu)
const ADDITIONAL_KEY_SPECIES = [
  {
    species_id: "FISH-IN-MAHSEER-01",
    scientific_name: "Tor putitora",
    common_name: "Golden Mahseer",
    genus: "Tor",
    family: "Cyprinidae",
    order_name: "Cypriniformes",
    water_type: "Freshwater",
    habitat: "Fast-flowing Himalayan rivers, rocky pools, and clear mountain streams",
    preferred_habitat: "Cold, oxygenated waters with gravel-pebble riverbeds",
    native_status: "Native",
    endemic_status: "Himalayan Region",
    conservation_status: "Endangered (EN)",
    typical_size: "60 - 120 cm (5 - 20 kg)",
    maximum_size: "275 cm (54 kg)",
    fishing_relevance: "The Ultimate Freshwater Game Fish of India (Trophy Sport)",
    identification_summary: "Elongated body, brilliant golden flank with olive back and reddish fins. Large thick lips with fleshy barbels, streamlined hydrodynamics for torrential currents.",
    image_url: "https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=1200&q=80",
    names: [
      { language: "Hindi", name: "गोल्डन महासीर", name_type: "common" },
      { language: "Hindi", name: "Mahseer", name_type: "common" },
      { language: "Hindi", name: "Tor", name_type: "local" },
      { language: "Hindi", name: "Sahar", name_type: "local" },
      { language: "Assamese", name: "Pithia", name_type: "local" },
      { language: "Bengali", name: "Mohashol", name_type: "local" },
      { language: "Punjabi", name: "Mahseer", name_type: "local" },
      { language: "Nepali", name: "Sahar", name_type: "local" },
    ],
    synonyms: ["Cyprinus putitora", "Barbus putitora"],
    distribution: [
      { state: "Uttarakhand", basin: "Ganges, Ramganga, Yamuna", region: "Himalayan" },
      { state: "Himachal Pradesh", basin: "Beas, Sutlej, Giri", region: "Himalayan" },
      { state: "Jammu & Kashmir", basin: "Jhelum, Chenab", region: "Himalayan" },
      { state: "Arunachal Pradesh", basin: "Brahmaputra, Siang, Subansiri", region: "North-East" },
    ],
  },
  {
    species_id: "FISH-IN-MAHSEER-02",
    scientific_name: "Tor khudree",
    common_name: "Deccan Mahseer",
    genus: "Tor",
    family: "Cyprinidae",
    order_name: "Cypriniformes",
    water_type: "Freshwater",
    habitat: "Rocky, deep river pools in peninsular India",
    preferred_habitat: "Clear flowing rivers with deep gorges",
    native_status: "Native",
    endemic_status: "Peninsular India / Western Ghats",
    conservation_status: "Endangered (EN)",
    typical_size: "45 - 80 cm (3 - 10 kg)",
    maximum_size: "150 cm (35 kg)",
    fishing_relevance: "Iconic Peninsular Sport Fish",
    identification_summary: "Deep-bodied carp with copper-bronze sheen, large scales, powerful caudal peduncle suited for battling rapid river currents.",
    image_url: "https://images.unsplash.com/photo-1524704654690-b56c05c78a00?auto=format&fit=crop&w=1200&q=80",
    names: [
      { language: "Kannada", name: "Bile meen", name_type: "local" },
      { language: "Marathi", name: "Khadchi", name_type: "local" },
      { language: "Malayalam", name: "Kuyil", name_type: "local" },
      { language: "Tamil", name: "Kendai", name_type: "local" },
    ],
    synonyms: ["Barbus khudree"],
    distribution: [
      { state: "Karnataka", basin: "Cauvery, Krishna", region: "South India" },
      { state: "Maharashtra", basin: "Krishna, Godavari", region: "Western India" },
      { state: "Kerala", basin: "Periyar, Chalakudy", region: "South India" },
    ],
  },
  {
    species_id: "FISH-IN-CATFISH-01",
    scientific_name: "Wallago attu",
    common_name: "Wallago (Boal)",
    genus: "Wallago",
    family: "Siluridae",
    order_name: "Siluriformes",
    water_type: "Freshwater",
    habitat: "Deep rivers, reservoirs, oxbow lakes and wetlands",
    preferred_habitat: "Deep sluggish waters with silt or muddy bottoms",
    native_status: "Native",
    conservation_status: "Vulnerable (VU)",
    typical_size: "60 - 120 cm (5 - 15 kg)",
    maximum_size: "240 cm (45 kg)",
    fishing_relevance: "Apex Freshwater Predator ('Freshwater Shark of India')",
    identification_summary: "Elongated, scaleless silver-grey body with a deeply cleft gaping mouth armed with multiple rows of sharp recurved teeth and long maxillary barbels.",
    image_url: "https://images.unsplash.com/photo-1535591273668-578e31182c4f?auto=format&fit=crop&w=1200&q=80",
    names: [
      { language: "Hindi", name: "बोआल", name_type: "common" },
      { language: "Hindi", name: "Boal", name_type: "common" },
      { language: "Hindi", name: "Padhan", name_type: "local" },
      { language: "Bengali", name: "বোয়াল", name_type: "local" },
      { language: "Bengali", name: "Boal", name_type: "local" },
      { language: "Odia", name: "Balia", name_type: "local" },
      { language: "Telugu", name: "Walagah", name_type: "local" },
      { language: "Tamil", name: "Attu vaalai", name_type: "local" },
      { language: "Assamese", name: "Borali", name_type: "local" },
      { language: "Punjabi", name: "Mullay", name_type: "local" },
    ],
    synonyms: ["Silurus attu"],
    distribution: [
      { state: "Pan-India", basin: "Ganges, Brahmaputra, Mahanadi, Godavari, Krishna", region: "Pan-India" },
    ],
  },
  {
    species_id: "FISH-IN-CARP-01",
    scientific_name: "Cirrhinus mrigala",
    common_name: "Mrigal Carp",
    genus: "Cirrhinus",
    family: "Cyprinidae",
    order_name: "Cypriniformes",
    water_type: "Freshwater",
    habitat: "Large rivers, lakes, ponds, and reservoirs across India",
    preferred_habitat: "Bottom waters with sandy or muddy substrates",
    native_status: "Native",
    conservation_status: "Least Concern (LC)",
    typical_size: "40 - 70 cm (2 - 4 kg)",
    maximum_size: "100 cm (13 kg)",
    fishing_relevance: "Major Indian Carp (Food & Sport)",
    identification_summary: "Streamlined cylindrical body, dark greyish above with silvery golden flanks, thin lips, and distinctive reddish-orange lower fin tips.",
    image_url: "https://images.unsplash.com/photo-1524704654690-b56c05c78a00?auto=format&fit=crop&w=1200&q=80",
    names: [
      { language: "Hindi", name: "मृगल", name_type: "common" },
      { language: "Hindi", name: "Mrigal", name_type: "common" },
      { language: "Hindi", name: "Nain", name_type: "local" },
      { language: "Bengali", name: "মৃগেল", name_type: "local" },
      { language: "Bengali", name: "Mrigel", name_type: "local" },
      { language: "Telugu", name: "Yerramosu", name_type: "local" },
      { language: "Tamil", name: "Mrigal", name_type: "local" },
      { language: "Odia", name: "Mirikali", name_type: "local" },
    ],
    synonyms: ["Cyprinus mrigala"],
    distribution: [
      { state: "Pan-India", basin: "Ganges, Godavari, Krishna, Mahanadi", region: "Pan-India" },
    ],
  },
  {
    species_id: "FISH-IN-TROUT-01",
    scientific_name: "Salmo trutta",
    common_name: "Brown Trout",
    genus: "Salmo",
    family: "Salmonidae",
    order_name: "Salmoniformes",
    water_type: "Freshwater",
    habitat: "Cold mountain streams and high-altitude lakes in Himalayas",
    preferred_habitat: "Cold, crystal clear oxygen-rich waters",
    native_status: "Introduced",
    conservation_status: "Least Concern (LC)",
    typical_size: "25 - 50 cm (0.5 - 2.5 kg)",
    maximum_size: "90 cm (8 kg)",
    fishing_relevance: "Prized Fly-Fishing Trophy in Himalayan Valleys",
    identification_summary: "Streamlined torpedo shape with olive-brown back, golden-yellow sides covered in black spots and reddish halo spots. Adipose fin present.",
    image_url: "https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=1200&q=80",
    names: [
      { language: "Hindi", name: "ब्राउन ट्राउट", name_type: "common" },
      { language: "Hindi", name: "Trout", name_type: "common" },
    ],
    distribution: [
      { state: "Himachal Pradesh", basin: "Tirthan, Baspa, Parvati", region: "Himalayan" },
      { state: "Jammu & Kashmir", basin: "Lidder, Sindh, Kokernag", region: "Himalayan" },
      { state: "Uttarakhand", basin: "Asiganga, Tons", region: "Himalayan" },
    ],
  },
  {
    species_id: "FISH-IN-COASTAL-01",
    scientific_name: "Lates calcarifer",
    common_name: "Asian Sea Bass (Barramundi / Bhetki)",
    genus: "Lates",
    family: "Latidae",
    order_name: "Perciformes",
    water_type: "Brackish / Coastal",
    habitat: "Estuaries, coastal lagoons, mangroves, and tidal rivers",
    preferred_habitat: "Tidal mangrove creeks and river mouths",
    native_status: "Native",
    conservation_status: "Least Concern (LC)",
    typical_size: "50 - 90 cm (3 - 10 kg)",
    maximum_size: "180 cm (60 kg)",
    fishing_relevance: "Superb Saltwater & Estuarine Game Fish",
    identification_summary: "High arched body with concave forehead, large oblique mouth, silvery grey sides, and a distinct pinkish eye glow in reflected light.",
    image_url: "https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=1200&q=80",
    names: [
      { language: "Bengali", name: "ভেটকি", name_type: "common" },
      { language: "Bengali", name: "Bhetki", name_type: "common" },
      { language: "Tamil", name: "Koduva", name_type: "local" },
      { language: "Telugu", name: "Pandugoppa", name_type: "local" },
      { language: "Malayalam", name: "Narimeen", name_type: "local" },
      { language: "Marathi", name: "Fitadar", name_type: "local" },
    ],
    synonyms: ["Holocentrus calcarifer"],
    distribution: [
      { state: "West Bengal", basin: "Sundarbans, Hooghly", region: "East Coast" },
      { state: "Odisha", basin: "Chilika, Mahanadi estuary", region: "East Coast" },
      { state: "Tamil Nadu", basin: "Pulicat, Cauvery delta", region: "South Coast" },
      { state: "Kerala", basin: "Vembanad, Ashtamudi", region: "West Coast" },
      { state: "Maharashtra", basin: "Konkan creeks", region: "West Coast" },
      { state: "Goa", basin: "Mandovi, Zuari estuaries", region: "West Coast" },
    ],
  },
];

async function seed() {
  console.log("🐟 Starting FishMap India Database Seed...");
  const db = await getClient();

  try {
    // 1. Initialize schema
    console.log("Applying schema DDL...");
    const schemaSql = fs.readFileSync(path.resolve(process.cwd(), "src", "lib", "schema.sql"), "utf-8");
    await db.exec(schemaSql);

    // Clean child tables for repeatable idempotent re-runs
    await db.exec(`
      DELETE FROM audit_logs;
      DELETE FROM reviews;
      DELETE FROM spot_species;
      DELETE FROM saved_spots;
      DELETE FROM reports;
      DELETE FROM user_contributions;
      DELETE FROM fish_species_names;
      DELETE FROM fish_species_sources;
      DELETE FROM fish_species_synonyms;
      DELETE FROM fish_species_distribution;
      DELETE FROM fish_species_images;
    `);

    // 2. Seed Default Admin & Angler Users
    console.log("Creating default users (Admin + Anglers)...");
    const seedAdminPassword = process.env.SEED_ADMIN_PASSWORD;
    const seedAnglerPassword = process.env.SEED_ANGLER_PASSWORD || seedAdminPassword;
    if (!seedAdminPassword) {
      throw new Error("SEED_ADMIN_PASSWORD is not set. Set it in .env.local before running the seed script (see README).");
    }
    const adminPasswordHash = await bcrypt.hash(seedAdminPassword, 10);
    const anglerPasswordHash = await bcrypt.hash(seedAnglerPassword, 10);

    const usersToSeed = [
      {
        id: "usr_admin_001",
        username: "admin",
        email: "fishmap@bagdeenterprises.in",
        password_hash: adminPasswordHash,
        full_name: "FishMap Admin",
        avatar_url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80",
        role: "admin",
        location: "New Delhi, India",
        bio: "Senior administrator and angler with 20+ years exploring Indian river systems.",
        score: 1250,
        rank_badge: "FishMap Expert",
      },
    ];

    for (const u of usersToSeed) {
      await db.query(
        `INSERT INTO users (id, username, email, password_hash, full_name, avatar_url, role, location, bio, score, rank_badge, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'active', NOW(), NOW())
         ON CONFLICT (id) DO UPDATE SET 
           username = EXCLUDED.username,
           email = EXCLUDED.email,
           role = EXCLUDED.role,
           score = EXCLUDED.score,
           rank_badge = EXCLUDED.rank_badge`,
        [u.id, u.username, u.email, u.password_hash, u.full_name, u.avatar_url, u.role, u.location, u.bio, u.score, u.rank_badge]
      );
    }

    // 3. Import CSV Species
    console.log("Importing species from FishMap_India_Fish_Species_Master_Starter_v0.1.csv...");
    const csvPath = path.resolve(process.cwd(), "FishMap_India_Fish_Species_Master_Starter_v0.1.csv");
    if (!fs.existsSync(csvPath)) {
      console.warn("CSV file not found, skipping CSV import");
    } else {
      const csvRaw = fs.readFileSync(csvPath, "utf-8").replace(/^\ufeff/, "");
      const rows = parseCSV(csvRaw);
      const headers = rows[0].map(h => h.trim());
      console.log(`CSV Headers detected (${headers.length}):`, headers.slice(0, 8).join(", ") + "...");

      const colIndex = {};
      headers.forEach((h, idx) => { colIndex[h] = idx; });

      let importedCount = 0;
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        if (!row || row.length < 3) continue;

        const speciesId = row[colIndex["species_id"]]?.trim();
        const scientificName = row[colIndex["scientific_name"]]?.trim();
        const commonName = row[colIndex["accepted_common_name"]]?.trim() || row[colIndex["english_name"]]?.trim() || scientificName;

        if (!speciesId || !scientificName) continue;

        const genus = row[colIndex["genus"]]?.trim() || null;
        const family = row[colIndex["family"]]?.trim() || null;
        const orderName = row[colIndex["order"]]?.trim() || null;
        const waterType = row[colIndex["water_type"]]?.trim() || "Freshwater";
        const nativeStatus = row[colIndex["native_status"]]?.trim() || "Native";
        const sourceName = row[colIndex["source_name"]]?.trim() || null;
        const sourceUrl = row[colIndex["source_url"]]?.trim() || null;
        const sourceYear = row[colIndex["source_year"]]?.trim() || null;
        const notes = row[colIndex["notes"]] || row[colIndex["notes\r"]] || null;

        const enrichment = ENRICHMENTS[speciesId];

        const pkId = `spec_${speciesId}`;
        await db.query(
          `INSERT INTO fish_species (
            id, species_id, scientific_name, common_name, genus, family, order_name,
            water_type, native_status, conservation_status, identification_summary,
            typical_size, maximum_size, fishing_relevance, is_active, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, true, NOW(), NOW())
          ON CONFLICT (species_id) DO UPDATE SET
            scientific_name = EXCLUDED.scientific_name,
            common_name = EXCLUDED.common_name,
            genus = EXCLUDED.genus,
            family = EXCLUDED.family,
            order_name = EXCLUDED.order_name,
            water_type = EXCLUDED.water_type,
            native_status = EXCLUDED.native_status,
            conservation_status = COALESCE(EXCLUDED.conservation_status, fish_species.conservation_status),
            identification_summary = COALESCE(EXCLUDED.identification_summary, fish_species.identification_summary),
            typical_size = COALESCE(EXCLUDED.typical_size, fish_species.typical_size),
            maximum_size = COALESCE(EXCLUDED.maximum_size, fish_species.maximum_size),
            fishing_relevance = COALESCE(EXCLUDED.fishing_relevance, fish_species.fishing_relevance)`,
          [
            pkId,
            speciesId,
            scientificName,
            commonName,
            genus,
            family,
            orderName,
            waterType,
            nativeStatus,
            enrichment?.conservation_status || "Least Concern (LC)",
            enrichment?.identification_summary || null,
            enrichment?.typical_size || null,
            enrichment?.maximum_size || null,
            enrichment?.fishing_relevance || "Sport & Food",
          ]
        );

        // Sources
        if (sourceName || sourceUrl) {
          await db.query(
            `INSERT INTO fish_species_sources (id, species_id, source_name, source_url, source_type, notes)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [`src_${speciesId}`, speciesId, sourceName, sourceUrl, sourceYear, notes]
          );
        }

        // Apply curated regional names if any
        if (enrichment?.names) {
          for (const n of enrichment.names) {
            await db.query(
              `INSERT INTO fish_species_names (id, species_id, language, name, name_type)
               VALUES ($1, $2, $3, $4, $5)`,
              [`name_${speciesId}_${n.language}_${n.name_type}_${Math.random().toString(36).slice(2, 5)}`, speciesId, n.language, n.name, n.name_type]
            );
          }
        }

        // Synonyms
        if (enrichment?.synonyms) {
          for (const syn of enrichment.synonyms) {
            await db.query(
              `INSERT INTO fish_species_synonyms (id, species_id, synonym) VALUES ($1, $2, $3)`,
              [`syn_${speciesId}_${Math.random().toString(36).slice(2, 5)}`, speciesId, syn]
            );
          }
        }

        // Distribution
        if (enrichment?.distribution) {
          for (const d of enrichment.distribution) {
            await db.query(
              `INSERT INTO fish_species_distribution (id, species_id, state, basin, region) VALUES ($1, $2, $3, $4, $5)`,
              [`dist_${speciesId}_${Math.random().toString(36).slice(2, 5)}`, speciesId, d.state, d.basin, d.region]
            );
          }
        }

        // Images
        if (enrichment?.image_url) {
          await db.query(
            `INSERT INTO fish_species_images (id, species_id, image_url, is_primary) VALUES ($1, $2, $3, true)`,
            [`img_${speciesId}_primary`, speciesId, enrichment.image_url]
          );
        }

        importedCount++;
      }
      console.log(`Successfully imported ${importedCount} species from starter CSV.`);
    }

    // 4. Seed Additional Key Game Species (Golden Mahseer, Deccan Mahseer, Wallago, Mrigal, Trout, Bhetki)
    console.log("Seeding additional key Indian game fish species...");
    for (const s of ADDITIONAL_KEY_SPECIES) {
      await db.query(
        `INSERT INTO fish_species (
          id, species_id, scientific_name, common_name, genus, family, order_name,
          water_type, habitat, preferred_habitat, native_status, endemic_status,
          conservation_status, identification_summary, typical_size, maximum_size,
          fishing_relevance, is_active, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, true, NOW(), NOW())
        ON CONFLICT (species_id) DO NOTHING`,
        [
          `spec_${s.species_id}`,
          s.species_id,
          s.scientific_name,
          s.common_name,
          s.genus,
          s.family,
          s.order_name,
          s.water_type,
          s.habitat,
          s.preferred_habitat,
          s.native_status,
          s.endemic_status || null,
          s.conservation_status,
          s.identification_summary,
          s.typical_size,
          s.maximum_size,
          s.fishing_relevance,
        ]
      );

      if (s.names) {
        for (const n of s.names) {
          await db.query(
            `INSERT INTO fish_species_names (id, species_id, language, name, name_type) VALUES ($1, $2, $3, $4, $5)`,
            [`name_${s.species_id}_${n.language}_${n.name_type}_${Math.random().toString(36).slice(2, 5)}`, s.species_id, n.language, n.name, n.name_type]
          );
        }
      }

      if (s.synonyms) {
        for (const syn of s.synonyms) {
          await db.query(
            `INSERT INTO fish_species_synonyms (id, species_id, synonym) VALUES ($1, $2, $3)`,
            [`syn_${s.species_id}_${Math.random().toString(36).slice(2, 5)}`, s.species_id, syn]
          );
        }
      }

      if (s.distribution) {
        for (const d of s.distribution) {
          await db.query(
            `INSERT INTO fish_species_distribution (id, species_id, state, basin, region) VALUES ($1, $2, $3, $4, $5)`,
            [`dist_${s.species_id}_${Math.random().toString(36).slice(2, 5)}`, s.species_id, d.state, d.basin, d.region]
          );
        }
      }

      if (s.image_url) {
        await db.query(
          `INSERT INTO fish_species_images (id, species_id, image_url, is_primary) VALUES ($1, $2, $3, true)`,
          [`img_${s.species_id}_primary`, s.species_id, s.image_url]
        );
      }
    }

    // 5. Seed Real Approved Fishing Spots across India
    console.log("Seeding approved fishing spots with species relations and reviews...");
    const spotsToSeed = [
      {
        id: "spot_wainganga_01",
        slug: "wainganga-river-fishing-point-balaghat",
        name: "Wainganga River Fishing Point",
        description: "Scenic and highly productive stretch along the Wainganga river in Balaghat. Deep pools and rocky outcrops create ideal holding areas for trophy Rohu, Catla, and predatory Wallago attu during post-monsoon and winter months.",
        water_body_type: "River",
        latitude: 21.8129,
        longitude: 80.1834,
        state: "Madhya Pradesh",
        district: "Balaghat",
        status: "approved",
        created_by: "usr_admin_001",
        approved_by: "usr_admin_001",
        cover_image_url: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80",
        images: [
          "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80",
          "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=80",
        ],
        species: ["FISH-FW-000181", "FISH-FW-000107", "FISH-IN-CATFISH-01"], // Rohu, Catla, Wallago
        reviews: [
          {
            id: "rev_w1",
            user_id: "usr_admin_001",
            rating: 5,
            comment: "Fabulous river spot! Landed a healthy 4.5kg Rohu using sweet corn and atta dough early in the morning right below the rocky curve.",
          },
          {
            id: "rev_w2",
            user_id: "usr_admin_001",
            rating: 5,
            comment: "Clean water and strong river flow. Wallago are very active on live bait right at dusk.",
          },
        ],
      },
      {
        id: "spot_cauvery_02",
        slug: "cauvery-river-bheemeshwari-angling-beat",
        name: "Cauvery River Bheemeshwari Beat",
        description: "The world-famous holy grail of Mahseer fishing. Forested stretch along the Cauvery river in Karnataka, known for magnificent Deccan Mahseer and deep turbulent eddies.",
        water_body_type: "River",
        latitude: 12.3167,
        longitude: 77.2167,
        state: "Karnataka",
        district: "Mandya",
        status: "approved",
        created_by: "usr_admin_001",
        approved_by: "usr_admin_001",
        cover_image_url: "https://images.unsplash.com/photo-1437482078695-73f5ca6c96e2?auto=format&fit=crop&w=1200&q=80",
        images: [
          "https://images.unsplash.com/photo-1437482078695-73f5ca6c96e2?auto=format&fit=crop&w=1200&q=80",
        ],
        species: ["FISH-IN-MAHSEER-02", "FISH-FW-000181", "FISH-FW-000107"], // Deccan Mahseer, Rohu, Catla
        reviews: [
          {
            id: "rev_c1",
            user_id: "usr_admin_001",
            rating: 5,
            comment: "True wilderness fishing. Caught and safely released a 9kg Deccan Mahseer. Respect the local wildlife and forest rules!",
          },
        ],
      },
      {
        id: "spot_ramganga_03",
        slug: "ramganga-river-corbett-outer-beat",
        name: "Ramganga River Corbett Outer Beat",
        description: "Pristine clear mountain river waters flowing out of Corbett national park outer buffer zone. Famous for the legendary Golden Mahseer.",
        water_body_type: "River",
        latitude: 29.6231,
        longitude: 78.8912,
        state: "Uttarakhand",
        district: "Pauri Garhwal",
        status: "approved",
        created_by: "usr_admin_001",
        approved_by: "usr_admin_001",
        cover_image_url: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80",
        images: [
          "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80",
        ],
        species: ["FISH-IN-MAHSEER-01", "FISH-IN-TROUT-01"], // Golden Mahseer, Trout
        reviews: [
          {
            id: "rev_r1",
            user_id: "usr_admin_001",
            rating: 5,
            comment: "Golden Mahseer on spoons and spinners! The strike is unbelievable, feels like hooking a locomotive.",
          },
        ],
      },
      {
        id: "spot_tirthan_04",
        slug: "tirthan-valley-trout-beat",
        name: "Tirthan Valley Trout Beat",
        description: "Cold, crystal clear Himalayan mountain stream dedicated to Brown and Rainbow Trout fly fishing near the Great Himalayan National Park.",
        water_body_type: "Stream",
        latitude: 31.6378,
        longitude: 77.3486,
        state: "Himachal Pradesh",
        district: "Kullu",
        status: "approved",
        created_by: "usr_admin_001",
        approved_by: "usr_admin_001",
        cover_image_url: "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1200&q=80",
        images: [
          "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1200&q=80",
        ],
        species: ["FISH-IN-TROUT-01"],
        reviews: [
          {
            id: "rev_t1",
            user_id: "usr_admin_001",
            rating: 5,
            comment: "Fly anglers paradise. Woolly Buggers and Adams dry flies work wonders in the ripples.",
          },
        ],
      },
      {
        id: "spot_chilika_05",
        slug: "chilika-lake-satapada-point",
        name: "Chilika Lake Satapada Point",
        description: "Largest coastal brackish lagoon in India. Great spot where the lagoon meets the Bay of Bengal, famous for Asian Sea Bass (Bhetki/Barramundi) and Mangrove Snappers.",
        water_body_type: "Lagoon",
        latitude: 19.6738,
        longitude: 85.4342,
        state: "Odisha",
        district: "Puri",
        status: "approved",
        created_by: "usr_admin_001",
        approved_by: "usr_admin_001",
        cover_image_url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80",
        images: [
          "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80",
        ],
        species: ["FISH-IN-COASTAL-01"],
        reviews: [
          {
            id: "rev_ch1",
            user_id: "usr_admin_001",
            rating: 4,
            comment: "Got a gorgeous 5kg Bhetki near the sea mouth during incoming tide with surface poppers.",
          },
        ],
      },
      {
        id: "spot_bhojtal_06",
        slug: "bhojtal-upper-lake-bhopal",
        name: "Bhojtal Upper Lake Catch Point",
        description: "Expansive man-made historical freshwater lake in Bhopal. Excellent carp and snakehead fishery with easy shore access and boat rentals.",
        water_body_type: "Lake",
        latitude: 23.2500,
        longitude: 77.3333,
        state: "Madhya Pradesh",
        district: "Bhopal",
        status: "approved",
        created_by: "usr_admin_001",
        approved_by: "usr_admin_001",
        cover_image_url: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80",
        images: [
          "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80",
        ],
        species: ["FISH-FW-000181", "FISH-FW-000107", "FISH-FW-000139", "FISH-IN-CARP-01"], // Rohu, Catla, Murrel, Mrigal
        reviews: [
          {
            id: "rev_b1",
            user_id: "usr_admin_001",
            rating: 4,
            comment: "Very consistent carp action. Rohu averaging 2-3kg bite readily in the quiet bays.",
          },
        ],
      },
      {
        id: "spot_powai_07",
        slug: "powai-lake-mumbai-angling-zone",
        name: "Powai Lake Angling Zone",
        description: "Urban freshwater lake in suburban Mumbai. Known historically for trophy Rohu and Murrel with active local angler community.",
        water_body_type: "Lake",
        latitude: 19.1250,
        longitude: 72.9056,
        state: "Maharashtra",
        district: "Mumbai Suburban",
        status: "approved",
        created_by: "usr_admin_001",
        approved_by: "usr_admin_001",
        cover_image_url: "https://images.unsplash.com/photo-1524704654690-b56c05c78a00?auto=format&fit=crop&w=1200&q=80",
        images: [
          "https://images.unsplash.com/photo-1524704654690-b56c05c78a00?auto=format&fit=crop&w=1200&q=80",
        ],
        species: ["FISH-FW-000181", "FISH-FW-000107", "FISH-FW-000139"],
        reviews: [
          {
            id: "rev_p1",
            user_id: "usr_admin_001",
            rating: 4,
            comment: "Fun city session. Heavy weed cover so weedless frog lures are a must for the snakeheads.",
          },
        ],
      },
      {
        id: "spot_sunderbans_08",
        slug: "sundarbans-tidal-estuary-channel",
        name: "Sundarbans Tidal Estuary Channel",
        description: "Dense mangrove tidal creeks in the Ganges delta. Home to Bhetki, giant threadfin, and estuarine catfishes.",
        water_body_type: "Estuary",
        latitude: 21.9497,
        longitude: 88.8999,
        state: "West Bengal",
        district: "South 24 Parganas",
        status: "approved",
        created_by: "usr_admin_001",
        approved_by: "usr_admin_001",
        cover_image_url: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=80",
        images: [
          "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=80",
        ],
        species: ["FISH-IN-COASTAL-01"],
        reviews: [],
      },
      // Pending spot for admin moderation testing
      {
        id: "spot_pending_01",
        slug: "old-dam-canal-point-pending",
        name: "Old Dam Canal Point",
        description: "Quiet spillway below the old masonry dam. Saw locals landing great Catla and Rohu on worms and dough balls.",
        water_body_type: "Canal",
        latitude: 22.0521,
        longitude: 80.2514,
        state: "Madhya Pradesh",
        district: "Balaghat",
        status: "pending",
        created_by: "usr_admin_001",
        approved_by: null,
        cover_image_url: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80",
        images: ["https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80"],
        species: ["FISH-FW-000181", "FISH-FW-000107"],
        reviews: [],
      },
      // Rejected spot for user history testing
      {
        id: "spot_rejected_01",
        slug: "canal-sluice-gate-rejected",
        name: "Canal Sluice Gate 4",
        description: "Concrete gate area on main canal.",
        water_body_type: "Canal",
        latitude: 21.9124,
        longitude: 80.3102,
        state: "Madhya Pradesh",
        district: "Balaghat",
        status: "rejected",
        rejection_reason: "Fishing is strictly prohibited near the government hydraulic barrage for public safety.",
        created_by: "usr_admin_001",
        approved_by: "usr_admin_001",
        cover_image_url: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=80",
        images: ["https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=80"],
        species: ["FISH-FW-000181"],
        reviews: [],
      },
      // Changes requested spot
      {
        id: "spot_changes_01",
        slug: "village-lotus-pond",
        name: "Village Lotus Pond",
        description: "Community pond with plenty of wild Snakehead and Climbing Perch.",
        water_body_type: "Pond",
        latitude: 21.7891,
        longitude: 80.0911,
        state: "Madhya Pradesh",
        district: "Balaghat",
        status: "changes_requested",
        admin_note: "Please specify if this pond is open to public angling or requires permission from the village Panchayat.",
        created_by: "usr_admin_001",
        approved_by: "usr_admin_001",
        cover_image_url: "https://images.unsplash.com/photo-1524704654690-b56c05c78a00?auto=format&fit=crop&w=1200&q=80",
        images: ["https://images.unsplash.com/photo-1524704654690-b56c05c78a00?auto=format&fit=crop&w=1200&q=80"],
        species: ["FISH-FW-000139", "FISH-FW-000018"],
        reviews: [],
      },
    ];

    for (const sp of spotsToSeed) {
      const approvedAt = sp.status === "approved" ? new Date().toISOString() : null;
      await db.query(
        `INSERT INTO fishing_spots (
          id, slug, name, description, water_body_type, latitude, longitude,
          state, district, status, created_by, approved_by, approved_at,
          rejection_reason, admin_note, cover_image_url, images, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, NOW(), NOW())
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          status = EXCLUDED.status,
          description = EXCLUDED.description,
          latitude = EXCLUDED.latitude,
          longitude = EXCLUDED.longitude`,
        [
          sp.id,
          sp.slug,
          sp.name,
          sp.description,
          sp.water_body_type,
          sp.latitude,
          sp.longitude,
          sp.state,
          sp.district,
          sp.status,
          sp.created_by,
          sp.approved_by,
          approvedAt,
          sp.rejection_reason || null,
          sp.admin_note || null,
          sp.cover_image_url,
          sp.images,
        ]
      );

      // Species relations
      for (const specId of sp.species) {
        await db.query(
          `INSERT INTO spot_species (id, spot_id, species_id, created_by, status, created_at)
           VALUES ($1, $2, $3, $4, 'verified', NOW())
           ON CONFLICT (spot_id, species_id) DO NOTHING`,
          [`ss_${sp.id}_${specId}`, sp.id, specId, sp.created_by]
        );
      }

      // Reviews
      if (sp.reviews) {
        for (const rev of sp.reviews) {
          await db.query(
            `INSERT INTO reviews (id, spot_id, user_id, rating, comment, status, created_at, updated_at)
             VALUES ($1, $2, $3, $4, $5, 'approved', NOW(), NOW())
             ON CONFLICT (user_id, spot_id) DO UPDATE SET
               rating = EXCLUDED.rating,
               comment = EXCLUDED.comment`,
            [rev.id, sp.id, rev.user_id, rev.rating, rev.comment]
          );
        }
      }
    }

    // 6. Record Audit Log for Admin Actions
    console.log("Seeding audit log records...");
    await db.query(
      `INSERT INTO audit_logs (id, actor_id, actor_name, action, entity_type, entity_id, details, created_at)
       VALUES 
       ('audit_01', 'usr_admin_001', 'FishMap Admin', 'SPOT_APPROVED', 'spot', 'spot_wainganga_01', 'Approved verified river spot in Balaghat MP', NOW() - INTERVAL '2 days'),
       ('audit_02', 'usr_admin_001', 'FishMap Admin', 'SPOT_APPROVED', 'spot', 'spot_cauvery_02', 'Approved iconic Cauvery Mahseer beat', NOW() - INTERVAL '1 day'),
       ('audit_03', 'usr_admin_001', 'FishMap Admin', 'SPOT_REJECTED', 'spot', 'spot_rejected_01', 'Rejected due to prohibited barrage safety zone', NOW() - INTERVAL '6 hours')`
    );

    // 7. Re-apply real per-species photos (Wikimedia Commons) if the manifest exists.
    // The manifest is built by scripts/download-fish-images.mjs; re-seeding wipes
    // fish_species_images, so drop the generic Unsplash rows and re-insert the
    // real photos here to keep them.
    const fishImageManifestPath = path.resolve(process.cwd(), "scripts", "fish-images-manifest.json");
    if (fs.existsSync(fishImageManifestPath)) {
      console.log("Re-applying real species photos from manifest...");
      const fishImageManifest = JSON.parse(fs.readFileSync(fishImageManifestPath, "utf-8"));
      for (const [speciesId, m] of Object.entries(fishImageManifest)) {
        await db.query(
          "DELETE FROM fish_species_images WHERE species_id = $1 AND image_url LIKE '%unsplash%'",
          [speciesId]
        );
        await db.query(
          `INSERT INTO fish_species_images (id, species_id, image_url, image_type, source, photographer, license, is_primary)
           VALUES ($1, $2, $3, 'photo', $4, $5, $6, true)
           ON CONFLICT (id) DO NOTHING`,
          [`img_${speciesId}_real`, speciesId, m.local, m.source || "Wikimedia Commons", m.artist || null, m.license || null]
        );
      }
      console.log(`Re-applied ${Object.keys(fishImageManifest).length} real species photos.`);
    }

    console.log("✅ FishMap India database seed completed successfully!");
  } catch (error) {
    console.error("❌ Seed failed with error:", error);
    process.exit(1);
  } finally {
    await db.close();
  }
}

seed();
