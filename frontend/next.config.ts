import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";

const nextConfig: NextConfig = {
  // Gera HTML/JS/CSS estáticos em out/, que o Go embute no executável. Não há servidor Next.js no app.
  output: dev ? undefined : "export",
  // Em desenvolvimento a API em Go escuta nesta porta (dev.go). No app final o Wails atende /api.
  ...(dev && {
    rewrites: async () => [{ source: "/api/:path*", destination: "http://127.0.0.1:9246/api/:path*" }],
    skipTrailingSlashRedirect: true,
  }),
  // /quadro vira /quadro/index.html, que o servidor de arquivos do Wails encontra.
  trailingSlash: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
