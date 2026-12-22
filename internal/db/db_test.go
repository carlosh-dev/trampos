package db

import (
	"context"
	"os"
	"path/filepath"
	"testing"

	"github.com/carlosh-dev/trampos/internal/db/store"
)

// Reabrir o app mantém os dados e não recria o quadro, mesmo com espaço, acento,
// "%" e "#" no caminho.
func TestOpenPersists(t *testing.T) {
	ctx := context.Background()
	dir := filepath.Join(t.TempDir(), "Application Support #1 100% José")
	if err := os.MkdirAll(dir, 0o700); err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(dir, "trampos.db")

	conn, err := Open(ctx, path)
	if err != nil {
		t.Fatal(err)
	}
	q := store.New(conn)
	board, err := q.GetBoard(ctx)
	if err != nil {
		t.Fatal(err)
	}
	cols, _ := q.ListColumns(ctx, board.ID)
	if len(cols) != len(defaultColumns) {
		t.Fatalf("colunas = %d", len(cols))
	}
	if err := q.DeleteColumn(ctx, cols[0].ID); err != nil {
		t.Fatal(err)
	}
	conn.Close()

	if _, err := os.Stat(path); err != nil {
		t.Fatalf("banco fora do lugar: %v", err)
	}
	conn, err = Open(ctx, path)
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	again, err := store.New(conn).GetBoard(ctx)
	if err != nil || again.ID != board.ID {
		t.Fatalf("quadro mudou: %v %v", again, err)
	}
	if cols, _ := store.New(conn).ListColumns(ctx, board.ID); len(cols) != len(defaultColumns)-1 {
		t.Errorf("colunas depois de reabrir = %d", len(cols))
	}
	var fk int
	if err := conn.QueryRow("PRAGMA foreign_keys").Scan(&fk); err != nil || fk != 1 {
		t.Errorf("foreign_keys = %d %v", fk, err)
	}
}
