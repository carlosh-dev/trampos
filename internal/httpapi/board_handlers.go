package httpapi

import (
	"database/sql"
	"errors"
	"net/http"

	"github.com/google/uuid"

	"github.com/carlosh-dev/trampos/internal/db/store"
)

// positionStep é o espaço entre itens adicionados no fim de uma lista.
// O front calcula o ponto médio entre vizinhos ao arrastar.
const positionStep = 1000

func pathID(w http.ResponseWriter, r *http.Request) (string, bool) {
	id, err := uuid.Parse(r.PathValue("id"))
	if err != nil {
		writeError(w, http.StatusNotFound, "Não encontrado.")
		return "", false
	}
	return id.String(), true
}

// GetBoard devolve o quadro com as colunas e as candidaturas em ordem.
func (s *Server) GetBoard(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	board, err := s.q.GetBoard(ctx)
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "Quadro não encontrado.")
		return
	}
	if err != nil {
		internalError(w, r, err)
		return
	}
	cols, err := s.q.ListColumns(ctx, board.ID)
	if err != nil {
		internalError(w, r, err)
		return
	}
	apps, err := s.q.ListApplicationsByBoard(ctx, board.ID)
	if err != nil {
		internalError(w, r, err)
		return
	}

	interviews, err := s.q.ListInterviewsByBoard(ctx, board.ID)
	if err != nil {
		internalError(w, r, err)
		return
	}
	byApp := map[string][]store.Interview{}
	for _, i := range interviews {
		byApp[i.ApplicationID] = append(byApp[i.ApplicationID], i)
	}

	out := make([]columnResponse, len(cols))
	index := map[string]int{}
	for i, c := range cols {
		out[i] = toColumn(c)
		index[c.ID] = i
	}
	for _, a := range apps {
		i := index[a.ColumnID]
		out[i].Applications = append(out[i].Applications, toApplication(a, byApp[a.ID]))
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"board": map[string]any{"id": board.ID, "name": board.Name, "columns": out},
	})
}

// ---- Colunas ----

func (s *Server) CreateColumn(w http.ResponseWriter, r *http.Request) {
	var in columnInput
	if !decodeJSON(w, r, &in) {
		return
	}
	ctx := r.Context()
	board, err := s.q.GetBoard(ctx)
	if err != nil {
		internalError(w, r, err)
		return
	}
	maxPos, err := s.q.MaxColumnPosition(ctx, board.ID)
	if err != nil {
		internalError(w, r, err)
		return
	}
	col := store.BoardColumn{Color: "#8B8B93", Position: maxPos + positionStep}
	if in.Name == nil {
		in.Name = new(string)
	}
	if errs := in.apply(&col); len(errs) > 0 {
		writeFieldErrors(w, errs)
		return
	}
	created, err := s.q.CreateColumn(ctx, store.CreateColumnParams{
		ID: uuid.NewString(), BoardID: board.ID, Name: col.Name, Color: col.Color, Position: col.Position,
	})
	if err != nil {
		internalError(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"column": toColumn(created)})
}

func (s *Server) UpdateColumn(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	var in columnInput
	if !decodeJSON(w, r, &in) {
		return
	}
	col, ok := s.findColumn(w, r, id)
	if !ok {
		return
	}
	if errs := in.apply(&col); len(errs) > 0 {
		writeFieldErrors(w, errs)
		return
	}
	updated, err := s.q.UpdateColumn(r.Context(), store.UpdateColumnParams{
		ID: col.ID, Name: col.Name, Color: col.Color, Position: col.Position,
	})
	if err != nil {
		internalError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"column": toColumn(updated)})
}

// DeleteColumn só apaga colunas vazias, para nenhuma candidatura sumir sem querer.
func (s *Server) DeleteColumn(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	col, ok := s.findColumn(w, r, id)
	if !ok {
		return
	}
	n, err := s.q.CountApplicationsInColumn(r.Context(), col.ID)
	if err != nil {
		internalError(w, r, err)
		return
	}
	if n > 0 {
		writeError(w, http.StatusConflict, "Mova ou exclua as candidaturas desta coluna antes de apagá-la.")
		return
	}
	if err := s.q.DeleteColumn(r.Context(), col.ID); err != nil {
		internalError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) findColumn(w http.ResponseWriter, r *http.Request, id string) (store.BoardColumn, bool) {
	col, err := s.q.GetColumn(r.Context(), id)
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "Coluna não encontrada.")
		return col, false
	}
	if err != nil {
		internalError(w, r, err)
		return col, false
	}
	return col, true
}

// ---- Candidaturas ----

func (s *Server) CreateApplication(w http.ResponseWriter, r *http.Request) {
	var in applicationInput
	if !decodeJSON(w, r, &in) {
		return
	}
	// Campos obrigatórios na criação: ausentes contam como vazios.
	for _, p := range []**string{&in.Company, &in.Role, &in.ColumnID} {
		if *p == nil {
			*p = new(string)
		}
	}
	var app store.Application
	columnID, errs := in.apply(&app)
	if len(errs) > 0 {
		writeFieldErrors(w, errs)
		return
	}
	ctx := r.Context()
	col, ok := s.findColumn(w, r, *columnID)
	if !ok {
		return
	}
	if in.Position == nil {
		maxPos, err := s.q.MaxApplicationPosition(ctx, col.ID)
		if err != nil {
			internalError(w, r, err)
			return
		}
		app.Position = maxPos + positionStep
	}
	if app.Requirements == "" {
		app.Requirements = "[]"
	}
	if !s.checkResume(w, r, app.ResumeID) {
		return
	}
	created, err := s.q.CreateApplication(ctx, store.CreateApplicationParams{
		ID: uuid.NewString(), ColumnID: col.ID, Position: app.Position, Company: app.Company, Role: app.Role,
		JobUrl:       app.JobUrl,
		Requirements: app.Requirements, Notes: app.Notes, Source: app.Source, WorkModel: app.WorkModel,
		Favorite: app.Favorite, AppliedAt: app.AppliedAt, ResumeID: app.ResumeID,
	})
	if err != nil {
		internalError(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"application": toApplication(created, nil)})
}

// UpdateApplication edita campos e também move o card (columnId e position).
func (s *Server) UpdateApplication(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	var in applicationInput
	if !decodeJSON(w, r, &in) {
		return
	}
	ctx := r.Context()
	app, err := s.q.GetApplication(ctx, id)
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "Candidatura não encontrada.")
		return
	}
	if err != nil {
		internalError(w, r, err)
		return
	}
	columnID, errs := in.apply(&app)
	if len(errs) > 0 {
		writeFieldErrors(w, errs)
		return
	}
	if columnID != nil && *columnID != app.ColumnID {
		if _, ok := s.findColumn(w, r, *columnID); !ok {
			return
		}
		app.ColumnID = *columnID
	}
	if in.ResumeID != nil && !s.checkResume(w, r, app.ResumeID) {
		return
	}
	updated, err := s.q.UpdateApplication(ctx, store.UpdateApplicationParams{
		ID: app.ID, ColumnID: app.ColumnID, Position: app.Position, Company: app.Company, Role: app.Role,
		JobUrl:       app.JobUrl,
		Requirements: app.Requirements, Notes: app.Notes, Source: app.Source, WorkModel: app.WorkModel,
		Favorite: app.Favorite, AppliedAt: app.AppliedAt, ResumeID: app.ResumeID,
	})
	if err != nil {
		internalError(w, r, err)
		return
	}
	interviews, err := s.q.ListInterviewsByApplication(ctx, app.ID)
	if err != nil {
		internalError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"application": toApplication(updated, interviews)})
}

func (s *Server) DeleteApplication(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	n, err := s.q.DeleteApplication(r.Context(), id)
	if err != nil {
		internalError(w, r, err)
		return
	}
	if n == 0 {
		writeError(w, http.StatusNotFound, "Candidatura não encontrada.")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
