package httpapi

import (
	"context"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/carlosh-dev/trampos/internal/db"
)

func TestInterviewLead(t *testing.T) {
	h, desk := newTestApp(t)
	col := getBoard(t, h).Board.Columns[0].ID
	rec := do(t, h, "POST", "/api/v1/applications", fmt.Sprintf(`{"columnId": %q, "company": "Nimbus", "role": "Dev"}`, col))
	appID := idFrom(t, rec.Body.Bytes(), "application")
	at := time.Now().Add(48 * time.Hour).UTC().Truncate(time.Second)
	do(t, h, "POST", "/api/v1/applications/"+appID+"/interviews", fmt.Sprintf(`{"at": %q}`, at.Format(time.RFC3339)))

	if body := do(t, h, "GET", "/api/v1/settings", "").Body.String(); !strings.Contains(body, `"interviewLead":60`) {
		t.Fatalf("padrão = %s", body)
	}
	rec = do(t, h, "PATCH", "/api/v1/settings", `{"interviewLead": 1440}`)
	if rec.Code != http.StatusOK || len(desk.alerts) != 1 {
		t.Fatalf("1 dia = %d %s %+v", rec.Code, rec.Body, desk.alerts)
	}
	if a := desk.alerts[0]; a.Title != "Entrevista em 1 dia: Nimbus" || !a.At.Equal(at.Add(-24*time.Hour)) {
		t.Errorf("aviso = %+v", a)
	}
	if do(t, h, "PATCH", "/api/v1/settings", `{"interviewLead": 0}`); len(desk.alerts) != 0 {
		t.Errorf("desligado, mas avisa: %+v", desk.alerts)
	}
	if rec := do(t, h, "PATCH", "/api/v1/settings", `{"interviewLead": 7}`); rec.Code != http.StatusUnprocessableEntity {
		t.Errorf("valor inválido = %d", rec.Code)
	}
}

func TestBackup(t *testing.T) {
	h, desk := newTestApp(t)
	col := getBoard(t, h).Board.Columns[0].ID
	do(t, h, "POST", "/api/v1/applications", fmt.Sprintf(`{"columnId": %q, "company": "Nimbus", "role": "Dev"}`, col))

	// Cancelar não grava nada.
	if rec := do(t, h, "POST", "/api/v1/backup", ""); rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"path":null`) {
		t.Fatalf("cancelar = %d %s", rec.Code, rec.Body)
	}

	// Substitui um arquivo que já existe e não deixa sobras na pasta.
	dir := t.TempDir()
	desk.save = filepath.Join(dir, "cópia d'água.db")
	if err := os.WriteFile(desk.save, []byte("antigo"), 0o600); err != nil {
		t.Fatal(err)
	}
	if rec := do(t, h, "POST", "/api/v1/backup", ""); rec.Code != http.StatusOK {
		t.Fatalf("backup = %d %s", rec.Code, rec.Body)
	}
	if files, _ := os.ReadDir(dir); len(files) != 1 {
		t.Errorf("sobras: %v", files)
	}
	conn, err := db.Open(context.Background(), desk.save)
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	var company string
	if err := conn.QueryRow("SELECT company FROM applications").Scan(&company); err != nil || company != "Nimbus" {
		t.Errorf("conteúdo = %q %v", company, err)
	}

	desk.save = filepath.Join(desk.dataDir, "trampos.db")
	if rec := do(t, h, "POST", "/api/v1/backup", ""); rec.Code != http.StatusUnprocessableEntity {
		t.Errorf("aceitou gravar sobre o banco em uso: %d", rec.Code)
	}
	if getBoard(t, h).Board.Columns[0].Applications[0].Company != "Nimbus" {
		t.Error("banco em uso foi alterado")
	}
	desk.save = filepath.Join(dir, "nao-existe", "x.db")
	if rec := do(t, h, "POST", "/api/v1/backup", ""); rec.Code != http.StatusUnprocessableEntity {
		t.Errorf("pasta inexistente = %d", rec.Code)
	}
}
