import type { MetadataRoute } from "next";

const SITE_URL = "https://fishmap.bagdeenterprises.in";

export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: SITE_URL, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/map`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/fish`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
  ];

  try {
    const res = await fetch(`${SITE_URL}/api/species?limit=1000`, {
      next: { revalidate: 86400 },
    });
    if (!res.ok) return staticRoutes;
    const data = (await res.json()) as {
      species?: Array<{ species_id?: string; updated_at?: string }>;
    };
    const fishRoutes: MetadataRoute.Sitemap = (data.species ?? [])
      .filter((s) => s.species_id)
      .map((s) => ({
        url: `${SITE_URL}/fish/${s.species_id}`,
        lastModified: s.updated_at ? new Date(s.updated_at) : now,
        changeFrequency: "monthly" as const,
        priority: 0.7,
      }));
    return [...staticRoutes, ...fishRoutes];
  } catch {
    return staticRoutes;
  }
}
