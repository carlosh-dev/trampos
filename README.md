# Trampos

Hub no estilo Kanban para registrar e acompanhar candidaturas em vagas de emprego.

## Estrutura

Um único app Next.js em `web/`, com a API escrita em Go usando as rotas `route.go`
do Next.js (recurso **experimental**, ligado por `experimental.goRoutes` no `next.config.ts`).

```
web/
  src/app/                 páginas (React) e rotas da API (route.go)
  src/app/api/v1/**/route.go   cada rota chama um handler de internal/httpapi
  src/proxy.ts             redireciona para /entrar quem não tem sessão válida
  internal/auth            senhas (bcrypt) e tokens JWT
  internal/httpapi         lógica da API, testável com go test
  internal/db              conexão, migrações (goose) e consultas tipadas (sqlc)
  cmd/migrate              aplica as migrações
docker-compose.yml         Postgres para desenvolvimento
```

## Rodando localmente

Pré-requisitos: Node 22+, pnpm, **Go 1.26+** e Docker.

```bash
# 1. Variáveis de ambiente (uma vez só)
cp .env.example .env

# 2. Banco Postgres local
docker compose up -d

# 3. Migrações
cd web
go run ./cmd/migrate up

# 4. App em http://localhost:3000 (front e API juntos)
pnpm install
pnpm dev
```

As rotas Go e as migrações leem o `.env` da raiz sozinhas. Variáveis definidas no
terminal têm prioridade sobre o arquivo. Para usar o Neon em vez do Docker, troque
`DATABASE_URL` no `.env`.

O Next.js compila as rotas Go com o `go` que estiver no `PATH` (ou em `TURBOPACK_GO`),
sem baixar outra versão sozinho. Se aparecer `go.mod requires go >= 1.26.0`, atualize o Go.

## Autenticação

- `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`.
- Senha com bcrypt. O JWT (HS256, 7 dias) vai num cookie `trampos_session` httpOnly e SameSite=Lax.
- O `proxy.ts` confere o JWT para redirecionar; quem autoriza de verdade é cada rota Go.
- `JWT_SECRET` precisa ter 32 caracteres ou mais e ser o mesmo para as rotas Go e o Next.js.

## Quadro

Cada conta nasce com um quadro e cinco colunas (Interesse, Aplicado, Entrevista, Oferta, Encerrado), que podem ser renomeadas, recoloridas, reordenadas e excluídas.

- `GET /api/v1/board`: o quadro com colunas e candidaturas, em ordem.
- `POST /api/v1/columns`, `PATCH /api/v1/columns/{id}`, `DELETE /api/v1/columns/{id}` (409 se a coluna ainda tiver candidaturas).
- `POST /api/v1/applications`, `PATCH /api/v1/applications/{id}` (editar ou mover: `columnId` + `position`), `DELETE /api/v1/applications/{id}`.
- A ordem usa posições decimais: ao mover, o item recebe o ponto médio entre os vizinhos, então só ele é gravado.
- No `PATCH`, campo ausente mantém o valor e `""` limpa os opcionais. Erros de validação voltam como 422 `{ error, details: { campo: mensagem } }`.
- No front, as mutações são otimistas (React Query) e voltam atrás se a API recusar.

## Testes

```bash
cd web
go test ./internal/...                     # testes unitários
TEST_DATABASE_URL="postgres://trampos:trampos@localhost:5432/trampos_test?sslmode=disable" \
  go test ./internal/...                   # inclui os de integração (crie o banco trampos_test antes)
pnpm lint && pnpm exec tsc --noEmit
```

## Banco de dados

- Migrações SQL em `web/internal/db/migrations` (goose), embutidas no binário.
- Consultas em `web/internal/db/queries`. Depois de alterar, gere o código Go com:

```bash
cd web
go run github.com/sqlc-dev/sqlc/cmd/sqlc@latest generate
```

## Componentes de interface

Os componentes em `web/src/components/ui` seguem o padrão do shadcn/ui (estilo new-york).
Para adicionar outros: `cd web && npx shadcn@latest add <componente>`.
As cores do tema escuro ficam em `web/src/app/globals.css`.

## Deploy

### Por que container

Em dezembro de 2026 a Vercel ainda não roda `route.go` como função nativa: o suporte
depende do adapter da Vercel, que ainda não foi lançado. Por isso o app vai para a Vercel
como **container** ([Container Runtime](https://vercel.com/docs/functions/runtimes/container), em beta).
`web/Dockerfile.vercel` compila o front e as rotas Go com `output: "standalone"` e roda
`node server.js`, que serve as páginas e a API juntas. A mesma imagem funciona em
qualquer host Docker (Railway, Fly.io, Render).

Quando a Vercel suportar Go nativamente, basta apagar o `Dockerfile.vercel` e voltar o
projeto para o framework Next.js.

### Passo a passo

1. **Banco no Neon.** Crie o projeto no Neon (ou pela integração do Neon na Vercel).
   Guarde as duas URLs: a com `-pooler` (para o app) e a direta (para migrações).
2. **Migrações**, da sua máquina, com a URL direta:
   ```bash
   cd web
   DATABASE_URL='postgres://...neon.tech/neondb?sslmode=require' go run ./cmd/migrate up
   ```
3. **Projeto na Vercel.** Importe o repositório e defina **Root Directory = `web`**.
   O `Dockerfile.vercel` faz a Vercel usar o Container Runtime. Se o projeto já tiver
   sido criado como Next.js, troque com `vercel project update --framework container --yes`.
4. **Variáveis de ambiente** (Production e Preview):
   - `DATABASE_URL`: a URL **com** `-pooler`, terminando em `?sslmode=require`.
   - `JWT_SECRET`: gere com `openssl rand -base64 48`. Nunca use o valor do `.env.example`.
5. **Deploy.** Faça push para a `main`. Depois confira `https://<seu-app>/api/v1/health`,
   que deve responder `{"database":"ok","status":"ok"}`.

### Testar a imagem localmente

```bash
cd web
docker build -f Dockerfile.vercel -t trampos .
docker run --rm -p 3000:80 --env-file ../.env -e DATABASE_URL='postgres://trampos:trampos@host.docker.internal:5432/trampos?sslmode=disable' trampos
```
