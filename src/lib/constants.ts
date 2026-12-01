export const WATER_BODY_TYPES = [
  "River",
  "Lake",
  "Dam",
  "Reservoir",
  "Pond",
  "Canal",
  "Stream",
  "Wetland",
  "Estuary",
  "Lagoon",
  "Sea",
  "Coastal area",
  "Other",
] as const;

export type WaterBodyType = (typeof WATER_BODY_TYPES)[number];
