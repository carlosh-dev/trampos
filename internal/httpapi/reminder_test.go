package httpapi

import (
	"fmt"
	"net/http"
	"strings"
	"testing"
	"time"
)

func TestReminderFlow(t *testing.T) {
	h, desk := newTestApp(t)
	col := getBoard(t, h).Board.Columns[0].ID
	rec := do(t, h, "POST", "/api/v1/applications", fmt.Sprintf(`{"columnId": %q, "company": "Nimbus", "role": "Dev"}`, col))
	appID := idFrom(t, rec.Body.Bytes(), "application")
	in := func(d time.Duration) string { return time.Now().Add(d).UTC().Format(time.RFC3339) }

	rec = do(t, h, "POST", "/api/v1/reminders", fmt.Sprintf(`{"text": " Responder a Marina ", "at": %q, "applicationId": %q}`, in(3*time.Hour), appID))
	if rec.Code != http.StatusCreated || !strings.Contains(rec.Body.String(), `"text":"Responder a Marina"`) {
		t.Fatalf("create = %d %s", rec.Code, rec.Body)
	}
	id := idFrom(t, rec.Body.Bytes(), "reminder")
	do(t, h, "POST", "/api/v1/reminders", fmt.Sprintf(`{"text": "Atrasado", "at": %q}`, in(-time.Hour)))

	// Entrevista avisa uma hora antes. A que começa em 30 minutos já passou do aviso.
	interviewAt := in(2 * time.Hour)
	do(t, h, "POST", "/api/v1/applications/"+appID+"/interviews", fmt.Sprintf(`{"title": "RH", "at": %q}`, interviewAt))
	do(t, h, "POST", "/api/v1/applications/"+appID+"/interviews", fmt.Sprintf(`{"at": %q}`, in(30*time.Minute)))
	if len(desk.alerts) != 2 {
		t.Fatalf("avisos = %+v", desk.alerts)
	}
	if a := desk.alerts[0]; a.Title != "Entrevista em 1 hora: Nimbus" || a.Body != "RH, Dev" || a.At.Add(time.Hour).UTC().Format(time.RFC3339) != interviewAt {
		t.Errorf("aviso da entrevista = %+v", a)
	}
	if a := desk.alerts[1]; a.Title != "Lembrete: Nimbus" || a.Body != "Responder a Marina" {
		t.Errorf("aviso do lembrete = %+v", a)
	}

	// Concluir tira o aviso; reabrir devolve.
	rec = do(t, h, "PATCH", "/api/v1/reminders/"+id, `{"done": true}`)
	if rec.Code != http.StatusOK || strings.Contains(rec.Body.String(), `"doneAt":null`) || len(desk.alerts) != 1 {
		t.Fatalf("concluir = %d %s %+v", rec.Code, rec.Body, desk.alerts)
	}
	if do(t, h, "PATCH", "/api/v1/reminders/"+id, `{"done": false}`); len(desk.alerts) != 2 {
		t.Errorf("reabrir: avisos = %+v", desk.alerts)
	}

	// Excluir a candidatura leva o lembrete e os avisos dela.
	do(t, h, "DELETE", "/api/v1/applications/"+appID, "")
	if body := do(t, h, "GET", "/api/v1/reminders", "").Body.String(); strings.Contains(body, id) || !strings.Contains(body, "Atrasado") {
		t.Errorf("lista = %s", body)
	}
	if len(desk.alerts) != 0 {
		t.Errorf("avisos órfãos = %+v", desk.alerts)
	}
}

func TestReminderValidation(t *testing.T) {
	h := newTestServer(t)
	rec := do(t, h, "POST", "/api/v1/reminders", `{"text": " "}`)
	if rec.Code != http.StatusUnprocessableEntity || !strings.Contains(rec.Body.String(), `"text"`) || !strings.Contains(rec.Body.String(), `"at"`) {
		t.Errorf("vazio = %d %s", rec.Code, rec.Body)
	}
	rec = do(t, h, "POST", "/api/v1/reminders", `{"text": "x", "at": "2026-12-20T14:00:00Z", "applicationId": "0b0f7c1e-6f0a-4c43-9a53-0d6f0f2f7a11"}`)
	if rec.Code != http.StatusUnprocessableEntity || !strings.Contains(rec.Body.String(), `"applicationId"`) {
		t.Errorf("candidatura inexistente = %d %s", rec.Code, rec.Body)
	}
	if rec := do(t, h, "DELETE", "/api/v1/reminders/0b0f7c1e-6f0a-4c43-9a53-0d6f0f2f7a11", ""); rec.Code != http.StatusNotFound {
		t.Errorf("delete inexistente = %d", rec.Code)
	}
}
