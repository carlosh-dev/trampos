import type { NextConfig } from "next";

// Em desenvolvimento, lê o .env da raiz do repositório. Variáveis já definidas
// no terminal têm prioridade. Na Vercel as variáveis vêm das configurações do projeto.
try {
  process.loadEnvFile("../.env");
} catch {
  // sem .env na raiz
}

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  // Fora da Vercel, gera .next/standalone (servidor Node + executável Go das rotas),
  // usado pelo Dockerfile. Na Vercel, o adapter dela empacota tudo sozinho.
  output: process.env.VERCEL ? undefined : "standalone",
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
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
