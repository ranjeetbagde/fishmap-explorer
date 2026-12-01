import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // Old /admin panel URL is removed — it now redirects to /bagde.
      { source: "/admin", destination: "/bagde", permanent: false },
      { source: "/admin/:path*", destination: "/bagde/:path*", permanent: false },
    ];
  },
};

export default nextConfig;
