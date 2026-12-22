package httpapi

import (
	"database/sql"
	"errors"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"

	"github.com/carlosh-dev/trampos/internal/db/store"
)

type reminderResponse struct {
	ID            string  `json:"id"`
	ApplicationID *string `json:"applicationId"`
	Text          string  `json:"text"`
	At            string  `json:"at"`
	DoneAt        *string `json:"doneAt"`
}

func toReminder(r store.Reminder) reminderResponse {
	return reminderResponse{ID: r.ID, ApplicationID: r.ApplicationID, Text: r.Text, At: r.At, DoneAt: r.DoneAt}
}

type reminderInput struct {
	ApplicationID *string `json:"applicationId"` // "" para desvincular
	Text          *string `json:"text"`
	At            *string `json:"at"` // RFC 3339
	Done          *bool   `json:"done"`
}

func (in *reminderInput) apply(r *store.Reminder) map[string]string {
	errs := map[string]string{}
	if in.Text != nil {
		r.Text = strings.TrimSpace(*in.Text)
		if n := utf8.RuneCountInString(r.Text); n < 1 {
			errs["text"] = "Escreva o que lembrar."
		} else if n > 200 {
			errs["text"] = "Texto longo demais."
		}
	}
	if in.At != nil {
		if t, err := time.Parse(time.RFC3339, *in.At); err != nil {
			errs["at"] = "Informe a data e a hora."
		} else {
			r.At = t.UTC().Format(time.RFC3339)
		}
	}
	if in.ApplicationID != nil {
		if *in.ApplicationID == "" {
			r.ApplicationID = nil
		} else if id, err := uuid.Parse(*in.ApplicationID); err != nil {
			errs["applicationId"] = "Candidatura inválida."
		} else {
			v := id.String()
			r.ApplicationID = &v
		}
	}
	if in.Done != nil {
		if !*in.Done {
			r.DoneAt = nil
		} else if r.DoneAt == nil {
			v := time.Now().UTC().Format(time.RFC3339)
			r.DoneAt = &v
		}
	}
	return errs
}

// ListReminders devolve os lembretes em ordem de data e se o sistema está bloqueando os avisos.
func (s *Server) ListReminders(w http.ResponseWriter, r *http.Request) {
	rows, err := s.q.ListReminders(r.Context())
	if err != nil {
		internalError(w, r, err)
		return
	}
	out := make([]reminderResponse, len(rows))
	for i, row := range rows {
		out[i] = toReminder(row)
	}
	writeJSON(w, http.StatusOK, map[string]any{"reminders": out, "alertsBlocked": s.desktop.AlertsBlocked()})
}

func (s *Server) CreateReminder(w http.ResponseWriter, r *http.Request) {
	var in reminderInput
	if !decodeJSON(w, r, &in) {
		return
	}
	// Campos obrigatórios na criação: ausentes contam como vazios.
	for _, p := range []**string{&in.Text, &in.At} {
		if *p == nil {
			*p = new(string)
		}
	}
	var rem store.Reminder
	if errs := in.apply(&rem); len(errs) > 0 {
		writeFieldErrors(w, errs)
		return
	}
	if !s.checkApplication(w, r, rem.ApplicationID) {
		return
	}
	created, err := s.q.CreateReminder(r.Context(), store.CreateReminderParams{
		ID: uuid.NewString(), ApplicationID: rem.ApplicationID, Text: rem.Text, At: rem.At,
	})
	if err != nil {
		internalError(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"reminder": toReminder(created)})
}

func (s *Server) UpdateReminder(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	var in reminderInput
	if !decodeJSON(w, r, &in) {
		return
	}
	rem, err := s.q.GetReminder(r.Context(), id)
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "Lembrete não encontrado.")
		return
	}
	if err != nil {
		internalError(w, r, err)
		return
	}
	if errs := in.apply(&rem); len(errs) > 0 {
		writeFieldErrors(w, errs)
		return
	}
	if in.ApplicationID != nil && !s.checkApplication(w, r, rem.ApplicationID) {
		return
	}
	updated, err := s.q.UpdateReminder(r.Context(), store.UpdateReminderParams{
		ID: rem.ID, ApplicationID: rem.ApplicationID, Text: rem.Text, At: rem.At, DoneAt: rem.DoneAt,
	})
	if err != nil {
		internalError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"reminder": toReminder(updated)})
}

func (s *Server) DeleteReminder(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	n, err := s.q.DeleteReminder(r.Context(), id)
	if err != nil {
		internalError(w, r, err)
		return
	}
	if n == 0 {
		writeError(w, http.StatusNotFound, "Lembrete não encontrado.")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// checkApplication confere se a candidatura escolhida no lembrete existe.
func (s *Server) checkApplication(w http.ResponseWriter, r *http.Request, id *string) bool {
	if id == nil {
		return true
	}
	_, err := s.q.GetApplication(r.Context(), *id)
	if errors.Is(err, sql.ErrNoRows) {
		writeFieldErrors(w, map[string]string{"applicationId": "Essa candidatura não existe mais."})
		return false
	}
	if err != nil {
		internalError(w, r, err)
		return false
	}
	return true
}
