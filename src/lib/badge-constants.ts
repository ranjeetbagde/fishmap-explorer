export interface BadgeTier {
  minScore: number;
  badge: string;
  description: string;
}

export const BADGE_TIERS: BadgeTier[] = [
  { minScore: 600, badge: "FishMap Expert", description: "Master angler and cornerstone contributor to Indian angling cartography." },
  { minScore: 300, badge: "Senior Contributor", description: "Seasoned explorer with dozens of verified spots and species records." },
  { minScore: 150, badge: "Fish Explorer", description: "Extensive mapper of Indian freshwater and coastal biodiversity." },
  { minScore: 75, badge: "Spot Contributor", description: "Reliable discoverer of productive fishing grounds." },
  { minScore: 25, badge: "Angler", description: "Active angler with approved community contributions." },
  { minScore: 0, badge: "Explorer", description: "New member exploring Indian waters." },
];

export function calculateBadge(score: number): string {
  for (const tier of BADGE_TIERS) {
    if (score >= tier.minScore) {
      return tier.badge;
    }
  }
  return "Explorer";
}
