// Package db abre a conexão com o Postgres (Neon) e aplica as migrações.
package db

import (
	"context"
	"database/sql"
	"embed"
	"fmt"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"
)

//go:embed migrations/*.sql
var migrations embed.FS

// Connect abre um pool de conexões. Em ambiente serverless, use a URL "pooled" do Neon.
func Connect(ctx context.Context, url string) (*pgxpool.Pool, error) {
	cfg, err := pgxpool.ParseConfig(url)
	if err != nil {
		return nil, fmt.Errorf("DATABASE_URL inválida: %w", err)
	}
	cfg.MaxConns = 5
	return pgxpool.NewWithConfig(ctx, cfg)
}

// Migrate aplica as migrações pendentes (direction "up") ou desfaz a última ("down").
func Migrate(ctx context.Context, pool *pgxpool.Pool, direction string) error {
	conn := stdlib.OpenDBFromPool(pool)
	defer conn.Close()

	goose.SetBaseFS(migrations)
	if err := goose.SetDialect("postgres"); err != nil {
		return err
	}
	return run(ctx, conn, direction)
}

func run(ctx context.Context, conn *sql.DB, direction string) error {
	switch direction {
	case "up":
		return goose.UpContext(ctx, conn, "migrations")
	case "down":
		return goose.DownContext(ctx, conn, "migrations")
	case "status":
		return goose.StatusContext(ctx, conn, "migrations")
	default:
		return fmt.Errorf("direção desconhecida %q (use up, down ou status)", direction)
	}
}
