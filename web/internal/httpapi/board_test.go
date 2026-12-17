package httpapi

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"testing"
)

type boardBody struct {
	Board struct {
		Columns []struct {
			ID           string `json:"id"`
			Name         string `json:"name"`
			Applications []struct {
				ID       string   `json:"id"`
				Company  string   `json:"company"`
				ColumnID string   `json:"columnId"`
				Reqs     []string `json:"requirements"`
			} `json:"applications"`
		} `json:"columns"`
	} `json:"board"`
}

func registerUser(t *testing.T, h http.Handler, email string) *http.Cookie {
	t.Helper()
	rec := do(t, h, "POST", "/api/v1/auth/register", fmt.Sprintf(`{"name":"T","email":%q,"password":"senha-forte-1"}`, email))
	if rec.Code != http.StatusCreated {
		t.Fatalf("register = %d %s", rec.Code, rec.Body)
	}
	return sessionCookie(t, rec)
}

func getBoard(t *testing.T, h http.Handler, c *http.Cookie) boardBody {
	t.Helper()
	rec := do(t, h, "GET", "/api/v1/board", "", c)
	if rec.Code != http.StatusOK {
		t.Fatalf("board = %d %s", rec.Code, rec.Body)
	}
	var b boardBody
	if err := json.Unmarshal(rec.Body.Bytes(), &b); err != nil {
		t.Fatal(err)
	}
	return b
}

func idFrom(t *testing.T, body []byte, key string) string {
	t.Helper()
	var m map[string]map[string]any
	if err := json.Unmarshal(body, &m); err != nil {
		t.Fatal(err)
	}
	return m[key]["id"].(string)
}

func TestBoardFlow(t *testing.T) {
	h := newTestServer(t)
	c := registerUser(t, h, "board@exemplo.com")

	b := getBoard(t, h, c)
	if len(b.Board.Columns) != 5 || b.Board.Columns[0].Name != "Interesse" {
		t.Fatalf("colunas iniciais erradas: %+v", b.Board.Columns)
	}
	interesse, entrevista := b.Board.Columns[0].ID, b.Board.Columns[2].ID

	// Criar candidatura.
	rec := do(t, h, "POST", "/api/v1/applications", fmt.Sprintf(`{
		"columnId": %q, "company": " Nimbus ", "role": "Engenheiro Go",
		"jobUrl": "https://vagas.exemplo.com/1", "nextInterviewAt": "2026-12-18T14:00:00-03:00",
		"requirements": ["Go", "go", " Postgres ", ""], "appliedAt": "2026-12-01", "workModel": "remoto"
	}`, interesse), c)
	if rec.Code != http.StatusCreated {
		t.Fatalf("create = %d %s", rec.Code, rec.Body)
	}
	appID := idFrom(t, rec.Body.Bytes(), "application")
	if !strings.Contains(rec.Body.String(), `"company":"Nimbus"`) || !strings.Contains(rec.Body.String(), `"requirements":["Go","Postgres"]`) {
		t.Errorf("normalização falhou: %s", rec.Body)
	}

	// Mover para Entrevista e limpar o link.
	rec = do(t, h, "PATCH", "/api/v1/applications/"+appID, fmt.Sprintf(`{"columnId": %q, "position": 500, "jobUrl": ""}`, entrevista), c)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"jobUrl":null`) {
		t.Fatalf("move = %d %s", rec.Code, rec.Body)
	}
	b = getBoard(t, h, c)
	if len(b.Board.Columns[2].Applications) != 1 || len(b.Board.Columns[0].Applications) != 0 {
		t.Fatalf("card não mudou de coluna: %+v", b.Board.Columns)
	}

	// Coluna com card não pode ser apagada; coluna nova vazia pode.
	if rec := do(t, h, "DELETE", "/api/v1/columns/"+entrevista, "", c); rec.Code != http.StatusConflict {
		t.Fatalf("delete coluna com card = %d", rec.Code)
	}
	rec = do(t, h, "POST", "/api/v1/columns", `{"name":"Teste técnico","color":"#a855f7"}`, c)
	if rec.Code != http.StatusCreated || !strings.Contains(rec.Body.String(), `"color":"#A855F7"`) {
		t.Fatalf("create coluna = %d %s", rec.Code, rec.Body)
	}
	newCol := idFrom(t, rec.Body.Bytes(), "column")
	if rec := do(t, h, "PATCH", "/api/v1/columns/"+newCol, `{"name":"Desafio","position":2500}`, c); rec.Code != http.StatusOK {
		t.Fatalf("rename coluna = %d %s", rec.Code, rec.Body)
	}
	b = getBoard(t, h, c)
	if b.Board.Columns[2].Name != "Desafio" {
		t.Errorf("reordenação falhou: coluna 3 = %q", b.Board.Columns[2].Name)
	}
	if rec := do(t, h, "DELETE", "/api/v1/columns/"+newCol, "", c); rec.Code != http.StatusNoContent {
		t.Fatalf("delete coluna vazia = %d", rec.Code)
	}

	// Apagar candidatura.
	if rec := do(t, h, "DELETE", "/api/v1/applications/"+appID, "", c); rec.Code != http.StatusNoContent {
		t.Fatalf("delete = %d", rec.Code)
	}
	if rec := do(t, h, "DELETE", "/api/v1/applications/"+appID, "", c); rec.Code != http.StatusNotFound {
		t.Fatalf("delete de novo = %d", rec.Code)
	}
}

func TestApplicationValidation(t *testing.T) {
	h := newTestServer(t)
	c := registerUser(t, h, "val@exemplo.com")
	col := getBoard(t, h, c).Board.Columns[0].ID

	rec := do(t, h, "POST", "/api/v1/applications", fmt.Sprintf(`{
		"columnId": %q, "company": "", "role": "", "jobUrl": "javascript:alert(1)",
		"nextInterviewAt": "amanhã", "workModel": "lua"
	}`, col), c)
	if rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("create inválido = %d %s", rec.Code, rec.Body)
	}
	for _, f := range []string{"company", "role", "jobUrl", "nextInterviewAt", "workModel"} {
		if !strings.Contains(rec.Body.String(), `"`+f+`"`) {
			t.Errorf("faltou erro para %s: %s", f, rec.Body)
		}
	}
}

func TestBoardIsolation(t *testing.T) {
	h := newTestServer(t)
	alice := registerUser(t, h, "alice@exemplo.com")
	bob := registerUser(t, h, "bob@exemplo.com")
	aliceCol := getBoard(t, h, alice).Board.Columns[0].ID
	bobCol := getBoard(t, h, bob).Board.Columns[0].ID

	rec := do(t, h, "POST", "/api/v1/applications", fmt.Sprintf(`{"columnId": %q, "company": "A", "role": "R"}`, aliceCol), alice)
	appID := idFrom(t, rec.Body.Bytes(), "application")

	// Bob não vê, não edita, não move para a coluna dele e não apaga.
	if rec := do(t, h, "PATCH", "/api/v1/applications/"+appID, `{"company":"hack"}`, bob); rec.Code != http.StatusNotFound {
		t.Errorf("bob editou card da alice: %d", rec.Code)
	}
	if rec := do(t, h, "DELETE", "/api/v1/applications/"+appID, "", bob); rec.Code != http.StatusNotFound {
		t.Errorf("bob apagou card da alice: %d", rec.Code)
	}
	if rec := do(t, h, "POST", "/api/v1/applications", fmt.Sprintf(`{"columnId": %q, "company": "B", "role": "R"}`, aliceCol), bob); rec.Code != http.StatusNotFound {
		t.Errorf("bob criou card na coluna da alice: %d", rec.Code)
	}
	if rec := do(t, h, "PATCH", "/api/v1/applications/"+appID, fmt.Sprintf(`{"columnId": %q}`, bobCol), alice); rec.Code != http.StatusNotFound {
		t.Errorf("alice moveu card para a coluna do bob: %d", rec.Code)
	}
	if rec := do(t, h, "DELETE", "/api/v1/columns/"+aliceCol, "", bob); rec.Code != http.StatusNotFound {
		t.Errorf("bob apagou coluna da alice: %d", rec.Code)
	}
	for _, col := range getBoard(t, h, bob).Board.Columns {
		if len(col.Applications) > 0 {
			t.Errorf("bob vê cards: %+v", col.Applications)
		}
	}
}
