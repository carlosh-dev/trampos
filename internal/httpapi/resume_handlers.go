package httpapi

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"unicode/utf8"

	"github.com/google/uuid"

	"github.com/carlosh-dev/trampos/internal/db/store"
)

// maxResumeSize limita cada arquivo, porque o conteúdo fica dentro do banco.
const maxResumeSize = 20 << 20

// ResumeExtensions são os formatos aceitos. Só documentos: o app abre o arquivo
// no programa padrão, então executáveis não podem entrar.
var ResumeExtensions = []string{".pdf", ".doc", ".docx", ".odt", ".rtf", ".txt", ".md"}

type resumeResponse struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	FileName     string `json:"fileName"`
	Size         int64  `json:"size"`
	Applications int64  `json:"applications"` // candidaturas que usam este currículo
	CreatedAt    string `json:"createdAt"`
}

func toResume(r store.Resume, applications int64) resumeResponse {
	return resumeResponse{ID: r.ID, Name: r.Name, FileName: r.FileName, Size: r.Size, Applications: applications, CreatedAt: r.CreatedAt}
}

func (s *Server) ListResumes(w http.ResponseWriter, r *http.Request) {
	rows, err := s.q.ListResumes(r.Context())
	if err != nil {
		internalError(w, r, err)
		return
	}
	out := make([]resumeResponse, len(rows))
	for i, row := range rows {
		out[i] = toResume(store.Resume{ID: row.ID, Name: row.Name, FileName: row.FileName, Size: row.Size, CreatedAt: row.CreatedAt}, row.Applications)
	}
	writeJSON(w, http.StatusOK, map[string]any{"resumes": out})
}

// AddResume abre a janela de escolher arquivo e copia o escolhido para o banco.
// Responde {"resume": null} quando a pessoa cancela.
func (s *Server) AddResume(w http.ResponseWriter, r *http.Request) {
	path, err := s.desktop.PickResume()
	if err != nil {
		internalError(w, r, err)
		return
	}
	if path == "" {
		writeJSON(w, http.StatusOK, map[string]any{"resume": nil})
		return
	}
	content, msg := readResume(path)
	if msg != "" {
		writeError(w, http.StatusUnprocessableEntity, msg)
		return
	}
	created, err := s.storeResume(r.Context(), filepath.Base(path), content)
	if err != nil {
		internalError(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"resume": toResume(created, 0)})
}

// readResume lê e valida o arquivo. msg explica a recusa.
func readResume(path string) (content []byte, msg string) {
	if !allowedExtension(path) {
		return nil, "Formato não aceito. Use PDF, Word, ODT, RTF, TXT ou MD."
	}
	info, err := os.Stat(path)
	if err != nil || !info.Mode().IsRegular() {
		return nil, "Não foi possível ler o arquivo."
	}
	if info.Size() > maxResumeSize {
		return nil, "O arquivo passa do limite de 20 MB."
	}
	if info.Size() == 0 {
		return nil, "O arquivo está vazio."
	}
	content, err = os.ReadFile(path)
	if err != nil {
		return nil, "Não foi possível ler o arquivo."
	}
	return content, ""
}

func allowedExtension(path string) bool {
	ext := strings.ToLower(filepath.Ext(path))
	for _, e := range ResumeExtensions {
		if e == ext {
			return true
		}
	}
	return false
}

func (s *Server) storeResume(ctx context.Context, fileName string, content []byte) (store.Resume, error) {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return store.Resume{}, err
	}
	defer tx.Rollback()
	q := s.q.WithTx(tx)
	name := truncate(strings.TrimSuffix(fileName, filepath.Ext(fileName)), 120)
	if name == "" {
		name = "Currículo"
	}
	created, err := q.CreateResume(ctx, store.CreateResumeParams{
		ID: uuid.NewString(), Name: name, FileName: fileName, Size: int64(len(content)),
	})
	if err != nil {
		return store.Resume{}, err
	}
	if err := q.CreateResumeFile(ctx, store.CreateResumeFileParams{ResumeID: created.ID, Content: content}); err != nil {
		return store.Resume{}, err
	}
	return created, tx.Commit()
}

func truncate(s string, max int) string {
	s = strings.TrimSpace(s)
	if r := []rune(s); len(r) > max {
		return strings.TrimSpace(string(r[:max]))
	}
	return s
}

func (s *Server) RenameResume(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	var in struct {
		Name string `json:"name"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	in.Name = strings.TrimSpace(in.Name)
	if n := utf8.RuneCountInString(in.Name); n < 1 || n > 120 {
		writeFieldErrors(w, map[string]string{"name": "O nome precisa ter de 1 a 120 caracteres."})
		return
	}
	_, err := s.q.RenameResume(r.Context(), store.RenameResumeParams{ID: id, Name: in.Name})
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "Currículo não encontrado.")
		return
	}
	if err != nil {
		internalError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// DeleteResume apaga o currículo. As candidaturas que o usavam ficam sem currículo.
func (s *Server) DeleteResume(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	n, err := s.q.DeleteResume(r.Context(), id)
	if err != nil {
		internalError(w, r, err)
		return
	}
	if n == 0 {
		writeError(w, http.StatusNotFound, "Currículo não encontrado.")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// OpenResume abre uma cópia somente leitura no programa padrão. O original fica
// no banco, então editar a cópia não mudaria nada; por isso ela é protegida.
func (s *Server) OpenResume(w http.ResponseWriter, r *http.Request) {
	resume, content, ok := s.loadResume(w, r)
	if !ok {
		return
	}
	if err := os.MkdirAll(s.tempDir, 0o700); err != nil {
		internalError(w, r, err)
		return
	}
	dir, err := os.MkdirTemp(s.tempDir, "abrir-")
	if err != nil {
		internalError(w, r, err)
		return
	}
	path := filepath.Join(dir, filepath.Base(resume.FileName))
	if err := os.WriteFile(path, content, 0o400); err != nil {
		internalError(w, r, err)
		return
	}
	if err := s.desktop.OpenFile(path); err != nil {
		internalError(w, r, fmt.Errorf("abrir currículo: %w", err))
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// SaveResume exporta o currículo para onde a pessoa escolher.
func (s *Server) SaveResume(w http.ResponseWriter, r *http.Request) {
	resume, content, ok := s.loadResume(w, r)
	if !ok {
		return
	}
	path, err := s.desktop.PickSavePath(resume.FileName)
	if err != nil {
		internalError(w, r, err)
		return
	}
	if path != "" {
		if err := os.WriteFile(path, content, 0o600); err != nil {
			writeError(w, http.StatusUnprocessableEntity, "Não foi possível salvar nesse local.")
			return
		}
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) loadResume(w http.ResponseWriter, r *http.Request) (store.Resume, []byte, bool) {
	id, ok := pathID(w, r)
	if !ok {
		return store.Resume{}, nil, false
	}
	resume, err := s.q.GetResume(r.Context(), id)
	var content []byte
	if err == nil {
		content, err = s.q.GetResumeFile(r.Context(), id)
	}
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "Currículo não encontrado.")
		return resume, nil, false
	}
	if err != nil {
		internalError(w, r, err)
		return resume, nil, false
	}
	return resume, content, true
}

// checkResume confere se o currículo escolhido na candidatura existe.
func (s *Server) checkResume(w http.ResponseWriter, r *http.Request, id *string) bool {
	if id == nil {
		return true
	}
	_, err := s.q.GetResume(r.Context(), *id)
	if errors.Is(err, sql.ErrNoRows) {
		writeFieldErrors(w, map[string]string{"resumeId": "Esse currículo não existe mais."})
		return false
	}
	if err != nil {
		internalError(w, r, err)
		return false
	}
	return true
}

// OpenLink abre um link da candidatura no navegador padrão. Só http e https,
// para um link salvo nunca disparar outro programa.
func (s *Server) OpenLink(w http.ResponseWriter, r *http.Request) {
	var in struct {
		URL string `json:"url"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	u, err := url.Parse(in.URL)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
		writeError(w, http.StatusUnprocessableEntity, "Link inválido.")
		return
	}
	if err := s.desktop.OpenURL(u.String()); err != nil {
		internalError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
