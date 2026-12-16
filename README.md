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
# 1. Variáveis de ambiente (uma vez só)
cp .env.example .env

# 2. Banco Postgres local
docker compose up -d

# 3. Migrações
cd api
go run ./cmd/migrate up

# 4. API em http://localhost:8080
go run ./cmd/api

# 5. Front em http://localhost:3000 (em outro terminal)
cd web
pnpm install
pnpm dev
```

Em desenvolvimento o Next encaminha `/api/v1/*` para `API_DEV_URL` (padrão `http://localhost:8080`).
A API e as migrações leem o `.env` da raiz sozinhas. Variáveis definidas no terminal
têm prioridade sobre o arquivo. Para usar o Neon em vez do Docker, troque `DATABASE_URL` no `.env`.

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
