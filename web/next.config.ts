import type { NextConfig } from "next";

// Em desenvolvimento o Next encaminha /api/v1/* para a API em Go rodando localmente.
// Na Vercel quem faz esse roteamento é o vercel.json (Services), antes de chegar no Next.
const apiDevUrl = process.env.API_DEV_URL ?? "http://localhost:8080";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    if (process.env.NODE_ENV !== "development") return [];
    return [{ source: "/api/v1/:path*", destination: `${apiDevUrl}/api/v1/:path*` }];
  },
};

export default nextConfig;
