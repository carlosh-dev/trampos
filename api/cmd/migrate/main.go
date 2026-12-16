// Aplica as migrações no banco apontado por DATABASE_URL.
//
//	go run ./cmd/migrate up      aplica as pendentes
//	go run ./cmd/migrate status  mostra o estado
//	go run ./cmd/migrate down    desfaz a última
package main

import (
	"context"
	"log/slog"
	"os"

	"github.com/carlosh-dev/trampos/api/internal/config"
	"github.com/carlosh-dev/trampos/api/internal/db"
)

func main() {
	config.LoadEnv()

	direction := "up"
	if len(os.Args) > 1 {
		direction = os.Args[1]
	}

	url := os.Getenv("DATABASE_URL")
	if url == "" {
		slog.Error("defina DATABASE_URL no terminal ou no arquivo .env da raiz (copie o .env.example); no Neon, use a URL direta, sem pooler")
		os.Exit(1)
	}

	ctx := context.Background()
	pool, err := db.Connect(ctx, url)
	if err != nil {
		slog.Error("conexão falhou", "err", err)
		os.Exit(1)
	}
	defer pool.Close()

	if err := db.Migrate(ctx, pool, direction); err != nil {
		slog.Error("migração falhou", "err", err)
		os.Exit(1)
	}
}
