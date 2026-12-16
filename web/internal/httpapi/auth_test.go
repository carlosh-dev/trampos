package httpapi

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/carlosh-dev/trampos/web/internal/auth"
	"github.com/carlosh-dev/trampos/web/internal/db"
)

// Testes de integração: rodam só com TEST_DATABASE_URL apontando para um banco descartável.
//
//	TEST_DATABASE_URL=postgres://trampos:trampos@localhost:5432/trampos_test?sslmode=disable go test ./...
func newTestServer(t *testing.T) http.Handler {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("defina TEST_DATABASE_URL para rodar os testes de integração")
	}
	ctx := context.Background()
	pool, err := db.Connect(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	if err := db.Migrate(ctx, pool, "up"); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, "TRUNCATE users CASCADE"); err != nil {
		t.Fatal(err)
	}
	tokens, _ := auth.NewTokens(strings.Repeat("s", 40), time.Hour)
	return Routes(NewServer(pool, tokens))
}

func do(t *testing.T, h http.Handler, method, path, body string, cookies ...*http.Cookie) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	for _, c := range cookies {
		req.AddCookie(c)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func sessionCookie(t *testing.T, rec *httptest.ResponseRecorder) *http.Cookie {
	t.Helper()
	for _, c := range rec.Result().Cookies() {
		if c.Name == CookieName {
			if !c.HttpOnly || c.SameSite != http.SameSiteLaxMode {
				t.Errorf("cookie sem HttpOnly/SameSite: %+v", c)
			}
			return c
		}
	}
	t.Fatalf("resposta sem cookie de sessão: %s", rec.Body)
	return nil
}

func TestAuthFlow(t *testing.T) {
	h := newTestServer(t)

	rec := do(t, h, "POST", "/api/v1/auth/register", `{"name":"Ana","email":"Ana@Exemplo.com","password":"senha-forte-1"}`)
	if rec.Code != http.StatusCreated {
		t.Fatalf("register = %d %s", rec.Code, rec.Body)
	}
	cookie := sessionCookie(t, rec)

	rec = do(t, h, "GET", "/api/v1/auth/me", "", cookie)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"email":"ana@exemplo.com"`) {
		t.Fatalf("me = %d %s", rec.Code, rec.Body)
	}

	// E-mail repetido, com outra caixa, é recusado.
	rec = do(t, h, "POST", "/api/v1/auth/register", `{"name":"Outra","email":"ANA@exemplo.com","password":"senha-forte-1"}`)
	if rec.Code != http.StatusUnprocessableEntity || !strings.Contains(rec.Body.String(), "Já existe") {
		t.Fatalf("register duplicado = %d %s", rec.Code, rec.Body)
	}

	rec = do(t, h, "POST", "/api/v1/auth/login", `{"email":"ana@exemplo.com","password":"errada-123"}`)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("login com senha errada = %d", rec.Code)
	}
	rec = do(t, h, "POST", "/api/v1/auth/login", `{"email":"ninguem@exemplo.com","password":"senha-forte-1"}`)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("login de e-mail inexistente = %d", rec.Code)
	}

	rec = do(t, h, "POST", "/api/v1/auth/login", `{"email":"ana@exemplo.com","password":"senha-forte-1"}`)
	if rec.Code != http.StatusOK {
		t.Fatalf("login = %d %s", rec.Code, rec.Body)
	}
	sessionCookie(t, rec)

	rec = do(t, h, "POST", "/api/v1/auth/logout", "", cookie)
	if rec.Code != http.StatusNoContent {
		t.Fatalf("logout = %d", rec.Code)
	}
	if c := rec.Result().Cookies(); len(c) == 0 || c[0].MaxAge >= 0 {
		t.Fatalf("logout não apagou o cookie: %+v", c)
	}
}

func TestMeRequiresSession(t *testing.T) {
	h := newTestServer(t)
	if rec := do(t, h, "GET", "/api/v1/auth/me", ""); rec.Code != http.StatusUnauthorized {
		t.Fatalf("me sem cookie = %d", rec.Code)
	}
	bad := &http.Cookie{Name: CookieName, Value: "nao.e.um.token"}
	if rec := do(t, h, "GET", "/api/v1/auth/me", "", bad); rec.Code != http.StatusUnauthorized {
		t.Fatalf("me com token inválido = %d", rec.Code)
	}
}

func TestRegisterValidation(t *testing.T) {
	h := newTestServer(t)
	rec := do(t, h, "POST", "/api/v1/auth/register", `{"name":"","email":"x","password":"123"}`)
	if rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("register inválido = %d", rec.Code)
	}
	var body struct{ Details map[string]string }
	_ = json.Unmarshal(rec.Body.Bytes(), &body)
	for _, f := range []string{"name", "email", "password"} {
		if body.Details[f] == "" {
			t.Errorf("faltou erro para %q: %s", f, rec.Body)
		}
	}
	if rec := do(t, h, "POST", "/api/v1/auth/register", `{"email":"a@b.com","password":"12345678","extra":1}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("campo desconhecido = %d", rec.Code)
	}
}

func TestRegisterCreatesDefaultColumns(t *testing.T) {
	h := newTestServer(t)
	rec := do(t, h, "POST", "/api/v1/auth/register", `{"name":"Bia","email":"bia@exemplo.com","password":"senha-forte-1"}`)
	if rec.Code != http.StatusCreated {
		t.Fatalf("register = %d %s", rec.Code, rec.Body)
	}
	pool, _ := db.Connect(context.Background(), os.Getenv("TEST_DATABASE_URL"))
	defer pool.Close()
	var n int
	err := pool.QueryRow(context.Background(), `
		SELECT count(*) FROM board_columns c JOIN boards b ON b.id = c.board_id
		JOIN users u ON u.id = b.user_id WHERE u.email = 'bia@exemplo.com'`).Scan(&n)
	if err != nil || n != len(defaultColumns) {
		t.Fatalf("colunas criadas = %d (%v), quero %d", n, err, len(defaultColumns))
	}
}
