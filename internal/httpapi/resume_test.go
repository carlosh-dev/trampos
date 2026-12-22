package httpapi

import (
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func writeFile(t *testing.T, name, content string) string {
	t.Helper()
	p := filepath.Join(t.TempDir(), name)
	if err := os.WriteFile(p, []byte(content), 0o600); err != nil {
		t.Fatal(err)
	}
	return p
}

func TestResumeFlow(t *testing.T) {
	h, d := newTestApp(t)

	// Cancelar a janela não cria nada.
	if rec := do(t, h, "POST", "/api/v1/resumes", ""); rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"resume":null`) {
		t.Fatalf("cancelar = %d %s", rec.Code, rec.Body)
	}

	d.pick = writeFile(t, "Currículo João.pdf", "%PDF-conteúdo")
	rec := do(t, h, "POST", "/api/v1/resumes", "")
	if rec.Code != http.StatusCreated || !strings.Contains(rec.Body.String(), `"name":"Currículo João"`) {
		t.Fatalf("adicionar = %d %s", rec.Code, rec.Body)
	}
	id := idFrom(t, rec.Body.Bytes(), "resume")
	// O app guarda uma cópia: apagar o original não afeta nada.
	os.Remove(d.pick)

	// Vincular a uma candidatura.
	col := getBoard(t, h).Board.Columns[0].ID
	rec = do(t, h, "POST", "/api/v1/applications", fmt.Sprintf(`{"columnId":%q,"company":"A","role":"R","resumeId":%q}`, col, id))
	if rec.Code != http.StatusCreated || !strings.Contains(rec.Body.String(), `"resumeId":"`+id) {
		t.Fatalf("vincular = %d %s", rec.Code, rec.Body)
	}
	appID := idFrom(t, rec.Body.Bytes(), "application")
	if rec := do(t, h, "GET", "/api/v1/resumes", ""); !strings.Contains(rec.Body.String(), `"applications":1`) {
		t.Errorf("contagem errada: %s", rec.Body)
	}

	// Abrir gera uma cópia idêntica com o nome original.
	if rec := do(t, h, "POST", "/api/v1/resumes/"+id+"/open", ""); rec.Code != http.StatusNoContent || len(d.openedFiles) != 1 {
		t.Fatalf("abrir = %d %s", rec.Code, rec.Body)
	}
	if b, _ := os.ReadFile(d.openedFiles[0]); string(b) != "%PDF-conteúdo" || filepath.Base(d.openedFiles[0]) != "Currículo João.pdf" {
		t.Errorf("cópia errada: %s %q", d.openedFiles[0], b)
	}

	// Exportar.
	d.save = filepath.Join(t.TempDir(), "saida.pdf")
	if rec := do(t, h, "POST", "/api/v1/resumes/"+id+"/save", ""); rec.Code != http.StatusNoContent {
		t.Fatalf("salvar = %d", rec.Code)
	}
	if b, _ := os.ReadFile(d.save); string(b) != "%PDF-conteúdo" {
		t.Errorf("exportado errado: %q", b)
	}

	if rec := do(t, h, "PATCH", "/api/v1/resumes/"+id, `{"name":" Backend "}`); rec.Code != http.StatusNoContent {
		t.Fatalf("renomear = %d", rec.Code)
	}
	if rec := do(t, h, "GET", "/api/v1/resumes", ""); !strings.Contains(rec.Body.String(), `"name":"Backend"`) {
		t.Errorf("nome não mudou: %s", rec.Body)
	}

	// Excluir desvincula, mas mantém a candidatura.
	if rec := do(t, h, "DELETE", "/api/v1/resumes/"+id, ""); rec.Code != http.StatusNoContent {
		t.Fatalf("excluir = %d", rec.Code)
	}
	rec = do(t, h, "PATCH", "/api/v1/applications/"+appID, `{"favorite":true}`)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"resumeId":null`) {
		t.Errorf("candidatura depois de excluir = %d %s", rec.Code, rec.Body)
	}
	if rec := do(t, h, "PATCH", "/api/v1/applications/"+appID, fmt.Sprintf(`{"resumeId":%q}`, id)); rec.Code != http.StatusUnprocessableEntity {
		t.Errorf("vincular currículo apagado = %d", rec.Code)
	}
}

func TestResumeRejectsBadFiles(t *testing.T) {
	h, d := newTestApp(t)
	for _, p := range []string{writeFile(t, "virus.exe", "x"), writeFile(t, "vazio.pdf", ""), filepath.Join(t.TempDir(), "sumiu.pdf")} {
		d.pick = p
		if rec := do(t, h, "POST", "/api/v1/resumes", ""); rec.Code != http.StatusUnprocessableEntity {
			t.Errorf("%s = %d %s", filepath.Base(p), rec.Code, rec.Body)
		}
	}
	d.pick = writeFile(t, "grande.pdf", strings.Repeat("a", maxResumeSize+1))
	if rec := do(t, h, "POST", "/api/v1/resumes", ""); rec.Code != http.StatusUnprocessableEntity {
		t.Errorf("grande = %d", rec.Code)
	}
}

func TestOpenLink(t *testing.T) {
	h, d := newTestApp(t)
	for _, u := range []string{"file:///etc/passwd", "javascript:alert(1)", "https://", ""} {
		if rec := do(t, h, "POST", "/api/v1/links/open", fmt.Sprintf(`{"url":%q}`, u)); rec.Code != http.StatusUnprocessableEntity {
			t.Errorf("%q = %d", u, rec.Code)
		}
	}
	if rec := do(t, h, "POST", "/api/v1/links/open", `{"url":"https://meet.exemplo.com/a?b=1"}`); rec.Code != http.StatusNoContent {
		t.Errorf("https = %d", rec.Code)
	}
	if len(d.openedURLs) != 1 {
		t.Errorf("abertos: %v", d.openedURLs)
	}
}
