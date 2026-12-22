package httpapi

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"

	"github.com/carlosh-dev/trampos/internal/db/store"
)

type interviewResponse struct {
	ID    string  `json:"id"`
	Title string  `json:"title"`
	At    string  `json:"at"`
	URL   *string `json:"url"`
	Notes string  `json:"notes"`
}

func toInterview(i store.Interview) interviewResponse {
	return interviewResponse{ID: i.ID, Title: i.Title, At: i.At, URL: i.Url, Notes: i.Notes}
}

func toInterviews(list []store.Interview) []interviewResponse {
	out := make([]interviewResponse, len(list))
	for n, i := range list {
		out[n] = toInterview(i)
	}
	return out
}

type interviewInput struct {
	Title *string `json:"title"`
	At    *string `json:"at"` // RFC 3339
	URL   *string `json:"url"`
	Notes *string `json:"notes"`
}

func (in *interviewInput) apply(i *store.Interview) map[string]string {
	errs := map[string]string{}
	if in.Title != nil {
		i.Title = strings.TrimSpace(*in.Title)
		if utf8.RuneCountInString(i.Title) > 120 {
			errs["title"] = "Texto longo demais."
		}
	}
	if in.At != nil {
		if t, err := time.Parse(time.RFC3339, *in.At); err != nil {
			errs["at"] = "Informe a data e a hora."
		} else {
			i.At = t.UTC().Format(time.RFC3339)
		}
	}
	if in.URL != nil {
		v, ok := parseLink(*in.URL)
		if !ok {
			errs["url"] = linkError
		}
		i.Url = v
	}
	if in.Notes != nil {
		i.Notes = strings.TrimSpace(*in.Notes)
		if utf8.RuneCountInString(i.Notes) > 5000 {
			errs["notes"] = "Texto longo demais."
		}
	}
	return errs
}

func (s *Server) CreateInterview(w http.ResponseWriter, r *http.Request) {
	appID, ok := pathID(w, r)
	if !ok {
		return
	}
	var in interviewInput
	if !decodeJSON(w, r, &in) {
		return
	}
	if in.At == nil {
		in.At = new(string) // obrigatória na criação: ausente conta como vazia
	}
	interview := store.Interview{ID: uuid.NewString(), ApplicationID: appID}
	if errs := in.apply(&interview); len(errs) > 0 {
		writeFieldErrors(w, errs)
		return
	}
	ctx := r.Context()
	if _, err := s.q.GetApplication(ctx, appID); errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "Candidatura não encontrada.")
		return
	} else if err != nil {
		internalError(w, r, err)
		return
	}
	var created store.Interview
	err := s.changeInterview(ctx, appID, func(q *store.Queries) (err error) {
		created, err = q.CreateInterview(ctx, store.CreateInterviewParams{
			ID: interview.ID, ApplicationID: appID, Title: interview.Title, At: interview.At, Url: interview.Url, Notes: interview.Notes,
		})
		return err
	})
	if err != nil {
		internalError(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"interview": toInterview(created)})
}

func (s *Server) UpdateInterview(w http.ResponseWriter, r *http.Request) {
	interview, ok := s.findInterview(w, r)
	if !ok {
		return
	}
	var in interviewInput
	if !decodeJSON(w, r, &in) {
		return
	}
	if errs := in.apply(&interview); len(errs) > 0 {
		writeFieldErrors(w, errs)
		return
	}
	ctx := r.Context()
	var updated store.Interview
	err := s.changeInterview(ctx, interview.ApplicationID, func(q *store.Queries) (err error) {
		updated, err = q.UpdateInterview(ctx, store.UpdateInterviewParams{
			ID: interview.ID, Title: interview.Title, At: interview.At, Url: interview.Url, Notes: interview.Notes,
		})
		return err
	})
	if err != nil {
		internalError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"interview": toInterview(updated)})
}

func (s *Server) DeleteInterview(w http.ResponseWriter, r *http.Request) {
	interview, ok := s.findInterview(w, r)
	if !ok {
		return
	}
	ctx := r.Context()
	err := s.changeInterview(ctx, interview.ApplicationID, func(q *store.Queries) error {
		_, err := q.DeleteInterview(ctx, interview.ID)
		return err
	})
	if err != nil {
		internalError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// changeInterview roda a mudança e marca a candidatura como atualizada, para ela não contar como parada.
func (s *Server) changeInterview(ctx context.Context, appID string, change func(*store.Queries) error) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	q := s.q.WithTx(tx)
	if err := change(q); err != nil {
		return err
	}
	if err := q.TouchApplication(ctx, appID); err != nil {
		return err
	}
	return tx.Commit()
}

func (s *Server) findInterview(w http.ResponseWriter, r *http.Request) (store.Interview, bool) {
	id, ok := pathID(w, r)
	if !ok {
		return store.Interview{}, false
	}
	interview, err := s.q.GetInterview(r.Context(), id)
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "Entrevista não encontrada.")
		return interview, false
	}
	if err != nil {
		internalError(w, r, err)
		return interview, false
	}
	return interview, true
}
