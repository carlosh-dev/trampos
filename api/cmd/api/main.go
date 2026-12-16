// Servidor HTTP da API do Trampos. A Vercel o executa como serviço Go (ver vercel.json).
package main

import (
	"context"
	"log/slog"
	"net/http"
	"os"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/carlosh-dev/trampos/api/internal/config"
	"github.com/carlosh-dev/trampos/api/internal/db"
	"github.com/carlosh-dev/trampos/api/internal/httpapi"
)

func main() {
	config.LoadEnv()

	ctx := context.Background()

	var pool *pgxpool.Pool
	if url := os.Getenv("DATABASE_URL"); url != "" {
		p, err := db.Connect(ctx, url)
		if err != nil {
			slog.Error("não foi possível conectar ao banco", "err", err)
			os.Exit(1)
		}
		defer p.Close()
		pool = p
	} else {
		slog.Warn("DATABASE_URL não configurada: a API sobe sem banco")
	}

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	srv := &http.Server{
		Addr:              ":" + port,
		Handler:           httpapi.NewRouter(pool),
		ReadHeaderTimeout: 10 * time.Second,
	}
	slog.Info("API ouvindo", "port", port)
	if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		slog.Error("servidor parou", "err", err)
		os.Exit(1)
	}
}
