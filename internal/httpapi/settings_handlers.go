package httpapi

import (
	"context"
	"net/http"
	"os"
	"path/filepath"
	"time"
)

// leadLabels são as antecedências aceitas para o aviso de entrevista, em minutos.
// Zero desliga o aviso. A tela Configurações oferece as mesmas opções.
var leadLabels = map[int64]string{
	0: "", 15: "15 minutos", 30: "30 minutos", 60: "1 hora", 120: "2 horas", 1440: "1 dia",
}

func (s *Server) GetSettings(w http.ResponseWriter, r *http.Request) {
	lead, err := s.q.GetInterviewLead(r.Context())
	if err != nil {
		internalError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"settings": map[string]any{"interviewLead": lead, "dataDir": s.dataDir}})
}

func (s *Server) UpdateSettings(w http.ResponseWriter, r *http.Request) {
	var in struct {
		InterviewLead *int64 `json:"interviewLead"`
	}
	if !decodeJSON(w, r, &in) {
		return
	}
	if in.InterviewLead != nil {
		if _, ok := leadLabels[*in.InterviewLead]; !ok {
			writeFieldErrors(w, map[string]string{"interviewLead": "Antecedência inválida."})
			return
		}
		if err := s.q.SetInterviewLead(r.Context(), *in.InterviewLead); err != nil {
			internalError(w, r, err)
			return
		}
	}
	s.GetSettings(w, r)
}

// OpenDataDir mostra a pasta de dados no Finder ou no Explorador de Arquivos.
func (s *Server) OpenDataDir(w http.ResponseWriter, r *http.Request) {
	if err := s.desktop.OpenFile(s.dataDir); err != nil {
		internalError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// SaveBackup grava uma cópia completa do banco, currículos incluídos, onde a pessoa escolher.
func (s *Server) SaveBackup(w http.ResponseWriter, r *http.Request) {
	path, err := s.desktop.PickSavePath("Trampos " + time.Now().Format("2006-01-02") + ".db")
	if err != nil {
		internalError(w, r, err)
		return
	}
	if path == "" {
		writeJSON(w, http.StatusOK, map[string]any{"path": nil})
		return
	}
	if s.isLiveDatabase(path) {
		writeError(w, http.StatusUnprocessableEntity, "Esse é o arquivo que o Trampos está usando. Escolha outro lugar.")
		return
	}
	if err := s.backupTo(r.Context(), path); err != nil {
		writeError(w, http.StatusUnprocessableEntity, "Não foi possível salvar nesse local.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"path": path})
}

// isLiveDatabase evita que o backup substitua o banco em uso.
func (s *Server) isLiveDatabase(path string) bool {
	live, err := os.Stat(filepath.Join(s.dataDir, "trampos.db"))
	if err != nil {
		return false
	}
	chosen, err := os.Stat(path)
	return err == nil && os.SameFile(live, chosen)
}

// backupTo escreve ao lado e só troca no fim: se falhar no meio, um backup
// anterior com o mesmo nome continua inteiro.
func (s *Server) backupTo(ctx context.Context, path string) error {
	tmp, err := os.CreateTemp(filepath.Dir(path), ".trampos-*.db")
	if err != nil {
		return err
	}
	defer os.Remove(tmp.Name())
	if err := tmp.Close(); err != nil {
		return err
	}
	if _, err := s.db.ExecContext(ctx, "VACUUM INTO ?", tmp.Name()); err != nil {
		return err
	}
	return os.Rename(tmp.Name(), path)
}
