// Package httpapi expõe a API HTTP do Trampos em /api/v1.
package httpapi

import (
	"context"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Server struct {
	pool *pgxpool.Pool // nil quando DATABASE_URL não está configurada
}

func NewRouter(pool *pgxpool.Pool) http.Handler {
	s := &Server{pool: pool}

	r := chi.NewRouter()
	r.Use(middleware.RequestID)
	r.Use(middleware.RealIP)
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)
	r.Use(middleware.Timeout(15 * time.Second))

	// A Vercel preserva o caminho original, então as rotas incluem o prefixo /api/v1.
	r.Route("/api/v1", func(r chi.Router) {
		r.Get("/health", s.health)
	})

	r.NotFound(func(w http.ResponseWriter, _ *http.Request) {
		writeError(w, http.StatusNotFound, "rota não encontrada")
	})
	return r
}

func (s *Server) health(w http.ResponseWriter, r *http.Request) {
	db := "not_configured"
	if s.pool != nil {
		ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
		defer cancel()
		if err := s.pool.Ping(ctx); err != nil {
			db = "unavailable"
		} else {
			db = "ok"
		}
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok", "database": db})
}
