# FishMap India — India Fish Species Map & Explorer

**FishMap India** is an open-source, map-based explorer for the fish species
of India: browse ~395 Indian freshwater and marine fish species, discover
approved angling spots, and explore native fish across Indian rivers, lakes,
reservoirs and coastlines on an interactive map.

Crowdsourced fishing map of India — discover approved angling spots and native
fish species across rivers, lakes, reservoirs and coastlines. Map-first web app:
opening it takes you straight to an interactive map with spot pins, species
filters, place search and spot previews.

Live: https://fishmap.bagdeenterprises.in

Keywords: FishMap India, India fish species map, Indian fish explorer, fish
species database India, Indian freshwater fish, Indian marine fish, fishing
spots India, angling map India.

## Screenshots

![FishMap India homepage on desktop](docs/screenshots/screenshot-desktop.png)

![FishMap India homepage on mobile](docs/screenshots/screenshot-mobile.png)

## Stack

- Next.js 16 (App Router) + React 19 + TypeScript
- Tailwind CSS v4, MapLibre GL
- Basemaps: MapTiler (Streets default) with CARTO Voyager fallback
- Database: embedded PGlite (PostgreSQL) in `./data/pgdata`, or external
  PostgreSQL + PostGIS via `DATABASE_URL`
- Auth: JWT (`jose`) + bcrypt, HTTP-only session cookies
- Signup email OTP: Resend (or SMTP fallback)

## Run locally

```bash
git clone https://github.com/ranjeetbagde/fishmap-explorer.git
cd fishmap-explorer
npm install
cp .env.example .env.local
# edit .env.local: set NEXT_PUBLIC_MAPTILER_API_KEY and AUTH_SECRET
npm run seed
npm run dev
```

Open http://localhost:3000.

## Environment variables

Copy `.env.example` to `.env.local` and fill in your own values. Never commit
`.env.local` — it is gitignored and holds real keys.

| Variable | Required | Notes |
|---|---|---|
| `NEXT_PUBLIC_MAPTILER_API_KEY` | Yes for MapTiler styles | Free key at https://cloud.maptiler.com — without it the map falls back to CARTO Voyager |
| `AUTH_SECRET` | Yes | Long random string for JWT signing |
| `DATABASE_URL` | No | Leave empty for embedded PGlite in `./data/pgdata` |
| `RESEND_API_KEY` | For signup OTP email | Or configure SMTP below instead |
| `EMAIL_FROM` | With Resend | e.g. `FishMap <fishmap@example.com>` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`, `SMTP_FROM` | SMTP fallback | Used only when `RESEND_API_KEY` is not set |
| `SEED_ADMIN_PASSWORD` | For `npm run seed` | Password for the seeded admin user |
| `SEED_ANGLER_PASSWORD` | No | Password for seeded demo anglers (defaults to the admin password) |
| `NEXT_PUBLIC_APP_URL` | No | Defaults to http://localhost:3000 |
| `STORAGE_DRIVER`, `STORAGE_DIR` | No | Local upload storage, defaults to `public/uploads` |

## Seed data

`npm run seed` imports 395+ fish species from
`FishMap_India_Fish_Species_Master_Starter_v0.1.csv` and creates the default
admin user plus demo spots and reviews. It needs `SEED_ADMIN_PASSWORD` set in
`.env.local` — the script never contains a password of its own.

## Admin

The admin suite lives at `/bagde` (not `/admin`). Only users with the `admin`
role can open it. There is no default password: set the admin password with
`SEED_ADMIN_PASSWORD` before seeding, or update it directly in the database.

## Assets in git

- `public/images/fish/*` — fish photos (244) are stored in git, so a fresh
  clone shows them. They can be regenerated with
  `node scripts/download-fish-images.mjs` followed by
  `node scripts/import-fish-images.mjs` (sources: Wikimedia Commons,
  iNaturalist). The scripts and manifest in `scripts/` are in git.
- Logo PNGs in `public/` (`logo-mark.png`, `logo-lockup.png`, `logo.png`,
  `icon.png`, `logo-icon.png`) are stored in git. The SVG versions
  (`logo-mark.svg`, `logo.svg`, `logo-horizontal.svg`, `favicon.svg`) are
  also in git.

## Project layout

- `src/app/` — routes: map home, fish database, spot detail, add-spot,
  my-spots, profile, login/register, `/bagde` admin
- `src/components/` — map view, logo, spot cards
- `src/lib/` — database, auth, OTP/email, map config, schema
- `scripts/` — seed, fish image download/import, species data

## Attribution

Developed by BlockGenius Technology (A Unit of Bagde Enterprises).
Map tiles © MapTiler / OpenStreetMap contributors.
