# Imagem de produção do Trampos (front Next.js + API Go em route.go).
# Plano B para a Vercel (Container Runtime) e para qualquer host Docker.
# Na Vercel, o caminho principal é o deploy nativo de Next.js; esta imagem só é
# usada se o projeto for trocado para o framework "container".

# ---- build: Node + Go 1.26 ----
FROM node:24-bookworm-slim AS build
COPY --from=golang:1.26-bookworm /usr/local/go /usr/local/go
ENV PATH=/usr/local/go/bin:$PATH \
    GOTOOLCHAIN=local \
    CGO_ENABLED=0 \
    NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /app

# Dependências primeiro, para aproveitar o cache das camadas.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN pnpm build

# ---- runtime: só o servidor standalone (Node + executável Go) ----
FROM node:24-bookworm-slim
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=80
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
EXPOSE 80
CMD ["node", "server.js"]
