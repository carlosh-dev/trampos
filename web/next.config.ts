import type { NextConfig } from "next";

// Em desenvolvimento, lê o .env da raiz do repositório. Variáveis já definidas
// no terminal têm prioridade. Na Vercel as variáveis vêm das configurações do projeto.
try {
  process.loadEnvFile("../.env");
} catch {
  // sem .env na raiz
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // A API do Trampos é escrita em Go: src/app/api/v1/**/route.go (recurso experimental do Next.js).
    goRoutes: true,
  },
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
