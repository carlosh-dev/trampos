// Package httpapi contém a lógica da API do Trampos. Cada arquivo route.go em
// src/app/api/v1 chama um método de Server; assim a lógica fica num pacote
// comum, testável com `go test`, e os route.go ficam com uma linha cada.
package httpapi

import (
	"context"
	"log/slog"
	"net/http"
	"os"
	"sync"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/carlosh-dev/trampos/web/internal/auth"
	"github.com/carlosh-dev/trampos/web/internal/config"
	"github.com/carlosh-dev/trampos/web/internal/db"
	"github.com/carlosh-dev/trampos/web/internal/db/store"
)

type Server struct {
	pool   *pgxpool.Pool // nil quando DATABASE_URL não está configurada
	q      *store.Queries
	tokens *auth.Tokens // nil quando JWT_SECRET está ausente ou é inválido
}

func NewServer(pool *pgxpool.Pool, tokens *auth.Tokens) *Server {
	s := &Server{pool: pool, tokens: tokens}
	if pool != nil {
		s.q = store.New(pool)
	}
	return s
}

var (
	defaultOnce   sync.Once
	defaultServer *Server
)

// Default devolve o Server do processo, criado na primeira requisição.
// Em produção todas as rotas Go rodam no mesmo processo e compartilham o pool.
func Default() *Server {
	defaultOnce.Do(func() {
		config.LoadEnv()

		tokens, err := auth.NewTokens(os.Getenv("JWT_SECRET"), 7*24*time.Hour)
		if err != nil {
			slog.Error("autenticação desativada", "err", err)
			tokens = nil
		}

		var pool *pgxpool.Pool
		if url := os.Getenv("DATABASE_URL"); url != "" {
			pool, err = db.Connect(context.Background(), url)
			if err != nil {
				slog.Error("não foi possível configurar o banco", "err", err)
				pool = nil
			}
		} else {
			slog.Warn("DATABASE_URL não configurada")
		}
		defaultServer = NewServer(pool, tokens)
	})
	return defaultServer
}

// Routes monta todas as rotas num ServeMux. As rotas reais vêm dos route.go;
// este mux serve aos testes e documenta o mapa da API em um só lugar.
func Routes(s *Server) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/v1/health", s.Health)
	mux.HandleFunc("POST /api/v1/auth/register", s.Register)
	mux.HandleFunc("POST /api/v1/auth/login", s.Login)
	mux.HandleFunc("POST /api/v1/auth/logout", s.Logout)
	mux.HandleFunc("GET /api/v1/auth/me", s.Me)
	mux.HandleFunc("GET /api/v1/board", s.GetBoard)
	mux.HandleFunc("POST /api/v1/columns", s.CreateColumn)
	mux.HandleFunc("PATCH /api/v1/columns/{id}", s.UpdateColumn)
	mux.HandleFunc("DELETE /api/v1/columns/{id}", s.DeleteColumn)
	mux.HandleFunc("POST /api/v1/applications", s.CreateApplication)
	mux.HandleFunc("PATCH /api/v1/applications/{id}", s.UpdateApplication)
	mux.HandleFunc("DELETE /api/v1/applications/{id}", s.DeleteApplication)
	return mux
}

func (s *Server) Health(w http.ResponseWriter, r *http.Request) {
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

// ready responde 503 e devolve false quando falta banco ou segredo do JWT.
func (s *Server) ready(w http.ResponseWriter) bool {
	switch {
	case s.q == nil:
		writeError(w, http.StatusServiceUnavailable, "Banco de dados não configurado.")
		return false
	case s.tokens == nil:
		writeError(w, http.StatusServiceUnavailable, "JWT_SECRET ausente ou com menos de 32 caracteres.")
		return false
	}
	return true
}
