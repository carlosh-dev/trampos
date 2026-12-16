# Trampos

Hub no estilo Kanban para registrar e acompanhar candidaturas em vagas de emprego.

## Estrutura

```
web/   Front em Next.js (App Router, TypeScript, Tailwind, shadcn/ui, React Query, zod)
api/   API em Go (chi, pgx, sqlc, goose) servida em /api/v1
vercel.json   Os dois serviços no mesmo projeto da Vercel (Vercel Services)
```

Na Vercel, `/api/v1/*` vai para o serviço Go e o resto vai para o Next.js.
Vercel Services e o runtime Go estão em beta na Vercel.

## Rodando localmente

Pré-requisitos: Node 22+, pnpm, Go 1.26+ e Docker.

```bash
# 1. Banco Postgres local
docker compose up -d

# 2. Migrações
cd api
export DATABASE_URL="postgres://trampos:trampos@localhost:5432/trampos?sslmode=disable"
go run ./cmd/migrate up

# 3. API em http://localhost:8080
go run ./cmd/api

# 4. Front em http://localhost:3000 (em outro terminal)
cd web
pnpm install
pnpm dev
```

Em desenvolvimento o Next encaminha `/api/v1/*` para `API_DEV_URL` (padrão `http://localhost:8080`).
Para usar o Neon em vez do Docker, troque `DATABASE_URL` pela URL do Neon.

## Banco de dados

- Migrações SQL em `api/internal/db/migrations` (goose), embutidas no binário.
- Consultas em `api/internal/db/queries`. Depois de alterar, gere o código Go com:

```bash
cd api
go run github.com/sqlc-dev/sqlc/cmd/sqlc@latest generate
```

## Componentes de interface

Os componentes em `web/src/components/ui` seguem o padrão do shadcn/ui (estilo new-york).
Para adicionar outros: `cd web && npx shadcn@latest add <componente>`.
As cores do tema escuro ficam em `web/src/app/globals.css`.

## Deploy na Vercel

1. Importe o repositório na Vercel (a raiz do projeto é a raiz do repositório).
2. Adicione o Neon pelo Marketplace da Vercel; ele cria `DATABASE_URL` no projeto.
3. Rode as migrações uma vez contra o Neon (passo 1 acima).
