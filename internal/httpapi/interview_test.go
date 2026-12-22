package httpapi

import (
	"fmt"
	"net/http"
	"strings"
	"testing"
)

func TestInterviewFlow(t *testing.T) {
	h := newTestServer(t)
	col := getBoard(t, h).Board.Columns[0].ID
	rec := do(t, h, "POST", "/api/v1/applications", fmt.Sprintf(`{"columnId": %q, "company": "Nimbus", "role": "Dev"}`, col))
	if !strings.Contains(rec.Body.String(), `"interviews":[]`) {
		t.Fatalf("create = %d %s", rec.Code, rec.Body)
	}
	appID := idFrom(t, rec.Body.Bytes(), "application")
	path := "/api/v1/applications/" + appID + "/interviews"

	rec = do(t, h, "POST", path, `{"title": " Técnica ", "at": "2026-12-20T14:00:00-03:00", "url": "https://meet.exemplo.com/1"}`)
	if rec.Code != http.StatusCreated || !strings.Contains(rec.Body.String(), `"title":"Técnica","at":"2026-12-20T17:00:00Z"`) {
		t.Fatalf("create = %d %s", rec.Code, rec.Body)
	}
	tecnica := idFrom(t, rec.Body.Bytes(), "interview")
	rec = do(t, h, "POST", path, `{"title": "RH", "at": "2026-12-10T14:00:00Z", "notes": "Falar de salário"}`)
	rh := idFrom(t, rec.Body.Bytes(), "interview")

	// O quadro traz as duas em ordem de data.
	body := do(t, h, "GET", "/api/v1/board", "").Body.String()
	if a, b := strings.Index(body, rh), strings.Index(body, tecnica); a < 0 || b < a {
		t.Errorf("ordem errada: %s", body)
	}

	// Campo ausente mantém o valor; vazio limpa o link.
	rec = do(t, h, "PATCH", "/api/v1/interviews/"+tecnica, `{"url": "", "notes": "Foi bem"}`)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"title":"Técnica","at":"2026-12-20T17:00:00Z","url":null,"notes":"Foi bem"`) {
		t.Fatalf("update = %d %s", rec.Code, rec.Body)
	}
	// Editar a candidatura não perde as entrevistas na resposta.
	if rec := do(t, h, "PATCH", "/api/v1/applications/"+appID, `{"favorite": true}`); !strings.Contains(rec.Body.String(), rh) {
		t.Errorf("entrevistas sumiram: %s", rec.Body)
	}

	if rec := do(t, h, "DELETE", "/api/v1/interviews/"+rh, ""); rec.Code != http.StatusNoContent {
		t.Fatalf("delete = %d", rec.Code)
	}
	if rec := do(t, h, "DELETE", "/api/v1/interviews/"+rh, ""); rec.Code != http.StatusNotFound {
		t.Fatalf("delete de novo = %d", rec.Code)
	}
	// Excluir a candidatura leva as entrevistas junto.
	do(t, h, "DELETE", "/api/v1/applications/"+appID, "")
	if rec := do(t, h, "PATCH", "/api/v1/interviews/"+tecnica, `{}`); rec.Code != http.StatusNotFound {
		t.Errorf("entrevista órfã = %d", rec.Code)
	}
}

func TestInterviewValidation(t *testing.T) {
	h := newTestServer(t)
	path := "/api/v1/applications/0b0f7c1e-6f0a-4c43-9a53-0d6f0f2f7a11/interviews"
	rec := do(t, h, "POST", path, `{"url": "javascript:alert(1)"}`)
	if rec.Code != http.StatusUnprocessableEntity || !strings.Contains(rec.Body.String(), `"at"`) || !strings.Contains(rec.Body.String(), `"url"`) {
		t.Errorf("inválida = %d %s", rec.Code, rec.Body)
	}
	if rec := do(t, h, "POST", path, `{"at": "2026-12-20T14:00:00Z"}`); rec.Code != http.StatusNotFound {
		t.Errorf("candidatura inexistente = %d", rec.Code)
	}
}
