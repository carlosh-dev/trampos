package db

import (
	"context"
	"os"
	"path/filepath"
	"testing"

	"github.com/google/uuid"
	"github.com/pressly/goose/v3"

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

// Quem já usava o app mantém a data e o link da entrevista ao atualizar.
func TestInterviewsMigration(t *testing.T) {
	ctx := context.Background()
	path := filepath.Join(t.TempDir(), "trampos.db")
	conn, err := Open(ctx, path)
	if err != nil {
		t.Fatal(err)
	}
	if err := goose.DownToContext(ctx, conn, "migrations", 1); err != nil {
		t.Fatal(err)
	}
	if _, err := conn.Exec(`
		INSERT INTO applications (id, column_id, position, company, role, notes, next_interview_at, interview_url)
		SELECT v.column1, (SELECT id FROM board_columns LIMIT 1), 1, 'Nimbus', 'Dev', v.column2, v.column3, v.column4 FROM (VALUES
			('com-data', 'Nota', '2026-12-20T17:00:00Z', 'https://meet.exemplo.com/1'),
			('so-link', 'Nota', NULL, 'https://meet.exemplo.com/2'),
			('nada', 'Nota', NULL, NULL)) v`); err != nil {
		t.Fatal(err)
	}
	conn.Close()

	conn, err = Open(ctx, path)
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	q := store.New(conn)
	list, err := q.ListInterviewsByApplication(ctx, "com-data")
	if err != nil || len(list) != 1 || list[0].At != "2026-12-20T17:00:00Z" || *list[0].Url != "https://meet.exemplo.com/1" {
		t.Fatalf("entrevista = %+v %v", list, err)
	}
	if id, err := uuid.Parse(list[0].ID); err != nil || id.Version() != 4 || id.Variant() != uuid.RFC4122 {
		t.Errorf("id = %q %v", list[0].ID, err)
	}
	for id, want := range map[string]string{"com-data": "Nota", "so-link": "Nota\nLink da entrevista: https://meet.exemplo.com/2", "nada": "Nota"} {
		if a, err := q.GetApplication(ctx, id); err != nil || a.Notes != want {
			t.Errorf("%s: observações = %q %v", id, a.Notes, err)
		}
	}
}
