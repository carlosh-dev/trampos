package httpapi

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
)

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		slog.Error("falha ao escrever resposta", "err", err)
	}
}

// writeError segue o formato { "error": "...", "details": ... } que o front espera.
func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]any{"error": msg})
}

// writeFieldErrors responde 422 com a mensagem de cada campo inválido.
func writeFieldErrors(w http.ResponseWriter, fields map[string]string) {
	writeJSON(w, http.StatusUnprocessableEntity, map[string]any{
		"error":   "Confira os campos destacados.",
		"details": fields,
	})
}

func internalError(w http.ResponseWriter, r *http.Request, err error) {
	slog.Error("erro interno", "path", r.URL.Path, "err", err)
	writeError(w, http.StatusInternalServerError, "Algo deu errado. Tente de novo em instantes.")
}

// decodeJSON lê o corpo como JSON, com limite de 1 MB e sem campos desconhecidos.
func decodeJSON(w http.ResponseWriter, r *http.Request, dst any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(dst); err != nil {
		writeError(w, http.StatusBadRequest, "Corpo da requisição inválido.")
		return false
	}
	if err := dec.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		writeError(w, http.StatusBadRequest, "Corpo da requisição inválido.")
		return false
	}
	return true
}
