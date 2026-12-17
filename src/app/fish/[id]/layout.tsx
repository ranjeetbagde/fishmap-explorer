import type { Metadata } from "next";

const SITE_URL = "https://fishmap.bagdeenterprises.in";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const res = await fetch(`${SITE_URL}/api/species/${id}`, {
      next: { revalidate: 86400 },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        species?: {
          common_name?: string;
          scientific_name?: string;
          habitat?: string;
          primary_image?: string;
        };
      };
      const s = data.species;
      if (s?.common_name) {
        const title = `${s.common_name} (${s.scientific_name ?? ""})`;
        const description =
          s.habitat ??
          `${s.common_name} — native fish species of India on FishMap India.`;
        return {
          title,
          description,
          alternates: { canonical: `/fish/${id}` },
          openGraph: {
            title: `${title} | FishMap India`,
            description,
            url: `${SITE_URL}/fish/${id}`,
            images: s.primary_image ? [s.primary_image] : ["/logo.png"],
          },
        };
      }
    }
  } catch {
    // fall through to default metadata
  }
  return {
    title: "Fish Species",
    alternates: { canonical: `/fish/${id}` },
  };
}

export default function FishDetailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
