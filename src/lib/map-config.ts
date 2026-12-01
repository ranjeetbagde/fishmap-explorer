// Clean Map Style & Provider Abstraction for FishMap India
// Primary Provider: MapTiler (Satellite / Hybrid v4) — listed in the basemap switcher
// Default opening style: MapTiler Streets (user's choice, 1 Dec 2026).
// Keyless fallback: CARTO Voyager (light) — used only if a MapTiler style fails,
// and NOT offered in the basemap switcher (Light Map + Light Clean removed 1 Dec 2026
// on the user's word).
// Map Engine: MapLibre GL JS
// Branding: FishMap India | Developed by BlockGenius Technology (A Unit of Bagde Enterprises)

import type { StyleSpecification } from "maplibre-gl";

export type MapProviderType = "maptiler" | "carto";

export type MapStyleIcon =
  | "map"
  | "sun"
  | "satellite"
  | "layers"
  | "globe"
  | "mountain"
  | "navigation"
  | "waves";

export interface MapStyleOption {
  id: string;
  name: string;
  provider: MapProviderType;
  styleUrl: string | StyleSpecification;
  icon: MapStyleIcon;
  description: string;
}

export const INDIA_MAP_CENTER: [number, number] = [78.9629, 20.5937];
export const INDIA_DEFAULT_ZOOM = 4.8;

export const APP_BRANDING = {
  name: "FishMap India",
  tagline: "Crowdsourced Fishing Map of India",
  developer: "BlockGenius Technology (A Unit of Bagde Enterprises)",
  attribution: "© FishMap India | Developed by BlockGenius Technology (A Unit of Bagde Enterprises)",
};

/**
 * Safely retrieves MapTiler API Key strictly from NEXT_PUBLIC_MAPTILER_API_KEY environment variable.
 * Never hard-coded.
 */
export function getMapTilerKey(): string {
  const key = process.env.NEXT_PUBLIC_MAPTILER_API_KEY;
  if (key && typeof key === "string" && key.trim().length > 0 && !key.includes("your_maptiler")) {
    return key.trim();
  }
  return "";
}

export function hasValidMapTilerKey(): boolean {
  return getMapTilerKey().length > 0;
}

/**
 * Keyless light basemap (CARTO Voyager / OpenStreetMap).
 * No longer the opening style — now only the fallback when a MapTiler
 * style fails (and the default when no MapTiler key exists).
 * No API key needed — public GL style JSON.
 */
export const VOYAGER_STYLE: MapStyleOption = {
  id: "voyager",
  name: "Light Map",
  provider: "carto",
  styleUrl: "https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json",
  icon: "map",
  description: "Clean light map with rivers, roads and place names — no key needed",
};

/**
 * Keyless extra-light basemap (CARTO Positron / OpenStreetMap).
 * Minimal, almost-white canvas so the spots stand out.
 */
export const POSITRON_STYLE: MapStyleOption = {
  id: "positron",
  name: "Light Clean",
  provider: "carto",
  styleUrl: "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json",
  icon: "sun",
  description: "Minimal light map, maximum focus on your spots — no key needed",
};

/** Fallback basemap used when a MapTiler style fails: the light CARTO Voyager map. */
export const FALLBACK_STYLE: MapStyleOption = VOYAGER_STYLE;

/**
 * FishMap India map styles offered in the basemap switcher.
 * Only the MapTiler styles (Hybrid, Pure Satellite, Outdoor Topo, Streets,
 * Ocean & Coastal). The keyless CARTO styles (Light Map / Voyager and
 * Light Clean / Positron) are NOT listed — Voyager is still the initial +
 * fallback style, just not a menu option. Without a valid MapTiler key the
 * switcher list is empty (and the switcher button is hidden).
 */
export function getMapStyles(customKey?: string): MapStyleOption[] {
  const maptilerKey = customKey || getMapTilerKey();

  if (!maptilerKey) return [];

  return [
    {
      id: "hybrid-v4",
      name: "Satellite / Hybrid",
      provider: "maptiler",
      styleUrl: `https://api.maptiler.com/maps/hybrid-v4/style.json?key=${maptilerKey}`,
      icon: "layers",
      description: "High-resolution satellite imagery with river systems, contour lines, and place names",
    },
    {
      id: "satellite",
      name: "Pure Satellite",
      provider: "maptiler",
      styleUrl: `https://api.maptiler.com/maps/satellite/style.json?key=${maptilerKey}`,
      icon: "globe",
      description: "Raw high-resolution satellite imagery without overlays",
    },
    {
      id: "outdoor-v2",
      name: "Outdoor Topo",
      provider: "maptiler",
      styleUrl: `https://api.maptiler.com/maps/outdoor-v2/style.json?key=${maptilerKey}`,
      icon: "mountain",
      description: "Topographic contours, elevation shading, rivers, and water bodies",
    },
    {
      id: "streets-v2",
      name: "Streets",
      provider: "maptiler",
      styleUrl: `https://api.maptiler.com/maps/streets-v2/style.json?key=${maptilerKey}`,
      icon: "navigation",
      description: "Detailed road network, access ways, and landmarks",
    },
    {
      id: "ocean",
      name: "Ocean & Coastal",
      provider: "maptiler",
      styleUrl: `https://api.maptiler.com/maps/ocean/style.json?key=${maptilerKey}`,
      icon: "waves",
      description: "Marine bathymetry, depth contours, and coastal waters",
    },
  ];
}

export function getDefaultMapStyle(customKey?: string): MapStyleOption {
  // Default opening style is MapTiler Streets (user's choice, 1 Dec 2026).
  // It must match the streets-v2 entry in getMapStyles above.
  // Without a MapTiler key there is no Streets to load, so the keyless
  // CARTO Voyager is the default instead — the map still opens.
  const maptilerKey = customKey || getMapTilerKey();
  if (!maptilerKey) return VOYAGER_STYLE;
  return {
    id: "streets-v2",
    name: "Streets",
    provider: "maptiler",
    styleUrl: `https://api.maptiler.com/maps/streets-v2/style.json?key=${maptilerKey}`,
    icon: "navigation",
    description: "Detailed road network, access ways, and landmarks",
  };
}
