// Package db abre o banco SQLite local e aplica as migrações.
package db

import (
	"context"
	"database/sql"
	"embed"
	"fmt"
	"net/url"
	"path/filepath"

	"github.com/google/uuid"
	"github.com/pressly/goose/v3"
	_ "modernc.org/sqlite" // driver em Go puro: compila para Windows sem CGO

	"github.com/carlosh-dev/trampos/internal/db/store"
)

//go:embed migrations/*.sql
var migrations embed.FS

// Colunas criadas na primeira abertura. Dá para renomear, reordenar e apagar depois.
var defaultColumns = []struct{ name, color string }{
	{"Interesse", "#8B8B93"},
	{"Aplicado", "#60A5FA"},
	{"Entrevista", "#FBBF24"},
	{"Oferta", "#4ADE80"},
	{"Encerrado", "#55555C"},
}

// Open abre (ou cria) o banco em path, aplica as migrações pendentes e garante
// que exista um quadro.
func Open(ctx context.Context, path string) (*sql.DB, error) {
	conn, err := sql.Open("sqlite", dsn(path))
	if err != nil {
		return nil, err
	}
	// Uma conexão basta para um app de um usuário e evita erros de banco ocupado.
	conn.SetMaxOpenConns(1)
	if err := prepare(ctx, conn); err != nil {
		conn.Close()
		return nil, err
	}
	return conn, nil
}

// dsn monta uma URI file:, que aceita espaços e caracteres especiais no caminho
// (por exemplo "Application Support" no Mac e C:\Users\José no Windows).
func dsn(path string) string {
	p := filepath.ToSlash(path)
	if len(p) > 0 && p[0] != '/' {
		p = "/" + p // C:/Users/... vira file:///C:/Users/...
	}
	q := url.Values{"_pragma": {"foreign_keys(1)", "journal_mode(WAL)", "busy_timeout(5000)"}}
	return (&url.URL{Scheme: "file", Path: p, RawQuery: q.Encode()}).String()
}

func prepare(ctx context.Context, conn *sql.DB) error {
	goose.SetBaseFS(migrations)
	goose.SetLogger(goose.NopLogger())
	if err := goose.SetDialect("sqlite3"); err != nil {
		return err
	}
	if err := goose.UpContext(ctx, conn, "migrations"); err != nil {
		return fmt.Errorf("migrações: %w", err)
	}
	if err := seed(ctx, conn); err != nil {
		return fmt.Errorf("quadro inicial: %w", err)
	}
	return nil
}

func seed(ctx context.Context, conn *sql.DB) error {
	tx, err := conn.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	q := store.New(tx)

	if _, err := q.GetBoard(ctx); err != sql.ErrNoRows {
		return err // nil quando o quadro já existe
	}
	board, err := q.CreateBoard(ctx, store.CreateBoardParams{ID: uuid.NewString(), Name: "Minhas candidaturas"})
	if err != nil {
		return err
	}
	for i, c := range defaultColumns {
		if _, err := q.CreateColumn(ctx, store.CreateColumnParams{
			ID: uuid.NewString(), BoardID: board.ID, Name: c.name, Color: c.color, Position: float64(i+1) * 1000,
		}); err != nil {
			return err
		}
	}
	return tx.Commit()
}
