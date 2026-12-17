import type { MetadataRoute } from "next";

const SITE_URL = "https://fishmap.bagdeenterprises.in";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/bagde/",
        "/login",
        "/register",
        "/my-spots",
        "/add-spot",
        "/profile/",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
