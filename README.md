# Trampos

App desktop para macOS e Windows que organiza candidaturas em vagas de emprego num quadro
Kanban. Tudo fica no seu computador: não há servidor, conta nem login.

## Onde ficam os dados

| Sistema | Pasta |
|---|---|
| macOS | `~/Library/Application Support/Trampos` |
| Windows | `%AppData%\Trampos` |

O arquivo `trampos.db` (SQLite) guarda as candidaturas **e os currículos**. Para fazer backup,
use **Configurações > Salvar backup**. Para restaurar ou mudar de computador, feche o app, renomeie
o backup para `trampos.db` e coloque-o nessa pasta no lugar do atual. Desinstalar o app não apaga a pasta.

## Estrutura

```
main.go, desktop.go      janela, menus e diálogos de arquivo (Wails 3)
alerts.go                avisos do sistema: lembretes e entrevistas
internal/httpapi         API em Go, chamada pela janela sem abrir porta de rede
internal/db              SQLite: migrações (goose) e consultas tipadas (sqlc)
frontend/                interface em React, compilada com Vite
build/                   ícone, metadados e empacotamento por sistema
```

O front faz `fetch("/api/v1/...")` normalmente. O Wails entrega essas requisições ao handler
Go dentro do mesmo processo, então nada fica exposto na rede.

## Desenvolvimento

Pré-requisitos: **Go 1.26+**, Node 22+, pnpm e o Wails 3. No Mac, também as ferramentas de
linha de comando do Xcode (`xcode-select --install`).

```bash
go install github.com/wailsapp/wails/v3/cmd/wails3@v3.1.0
wails3 task dev     # usa um banco separado, em .dados/, para não misturar com os seus dados
```

```bash
wails3 task test                        # testes em Go e do front, tipos e lint
```

## Gerar o app

```bash
wails3 package                          # no Mac: bin/Trampos.app
wails3 task darwin:package:dmg          # no Mac: bin/Trampos.dmg (Apple Silicon e Intel)
wails3 package GOOS=windows ARCH=amd64  # bin/Trampos-amd64-installer.exe (precisa do NSIS)
```

O instalador do Windows também pode ser gerado no Mac (`brew install makensis`). O workflow
`App desktop` do GitHub Actions gera os dois a cada push na `main` ou pull request.

Os apps ainda não têm assinatura paga da Apple nem da Microsoft, então quem baixar vê um aviso
na primeira abertura:

- **macOS:** Ajustes do Sistema > Privacidade e Segurança > Abrir Mesmo Assim.
- **Windows:** Mais informações > Executar assim mesmo.

## Banco de dados

As migrações em `internal/db/migrations` rodam sozinhas quando o app abre. Uma migração que já
foi distribuída não deve ser editada: crie outra. Depois de mudar as consultas em
`internal/db/queries`, gere o código:

```bash
go run github.com/sqlc-dev/sqlc/cmd/sqlc@v1.31.1 generate
```
