// Package httpapi contém a API do Trampos. No app desktop ela roda dentro do
// próprio processo: a janela faz fetch em /api/v1 e o Wails entrega a requisição
// a este handler, sem abrir nenhuma porta de rede.
package httpapi

import (
	"database/sql"
	"net/http"

	"github.com/carlosh-dev/trampos/internal/db/store"
)

// Desktop reúne o que depende do sistema operacional, para a API ser testável sem janela.
type Desktop interface {
	// PickResume abre a janela de escolher arquivo. Caminho vazio: a pessoa cancelou.
	PickResume() (string, error)
	// PickSavePath abre a janela de salvar. Caminho vazio: a pessoa cancelou.
	PickSavePath(fileName string) (string, error)
	// OpenFile abre o arquivo no programa padrão, ou a pasta no gerenciador de arquivos.
	OpenFile(path string) error
	// OpenURL abre o link no navegador padrão.
	OpenURL(url string) error
	// ScheduleAlerts troca os avisos agendados no sistema por esta lista.
	ScheduleAlerts(list []Alert)
	// AlertsBlocked diz se o sistema não deixa o app avisar.
	AlertsBlocked() bool
}

type Server struct {
	db      *sql.DB
	q       *store.Queries
	desktop Desktop
	dataDir string // pasta com o trampos.db
	tempDir string // cópias de currículos abertas para leitura
}

func NewServer(db *sql.DB, desktop Desktop, dataDir, tempDir string) *Server {
	return &Server{db: db, q: store.New(db), desktop: desktop, dataDir: dataDir, tempDir: tempDir}
}

// Routes monta todas as rotas da API.
func Routes(s *Server) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/v1/board", s.GetBoard)
	mux.HandleFunc("POST /api/v1/columns", s.CreateColumn)
	mux.HandleFunc("PATCH /api/v1/columns/{id}", s.UpdateColumn)
	mux.HandleFunc("DELETE /api/v1/columns/{id}", s.DeleteColumn)
	mux.HandleFunc("POST /api/v1/applications", s.CreateApplication)
	mux.HandleFunc("PATCH /api/v1/applications/{id}", s.UpdateApplication)
	mux.HandleFunc("DELETE /api/v1/applications/{id}", s.DeleteApplication)
	mux.HandleFunc("POST /api/v1/applications/{id}/interviews", s.CreateInterview)
	mux.HandleFunc("PATCH /api/v1/interviews/{id}", s.UpdateInterview)
	mux.HandleFunc("DELETE /api/v1/interviews/{id}", s.DeleteInterview)
	mux.HandleFunc("GET /api/v1/reminders", s.ListReminders)
	mux.HandleFunc("POST /api/v1/reminders", s.CreateReminder)
	mux.HandleFunc("PATCH /api/v1/reminders/{id}", s.UpdateReminder)
	mux.HandleFunc("DELETE /api/v1/reminders/{id}", s.DeleteReminder)
	mux.HandleFunc("GET /api/v1/resumes", s.ListResumes)
	mux.HandleFunc("POST /api/v1/resumes", s.AddResume)
	mux.HandleFunc("PATCH /api/v1/resumes/{id}", s.RenameResume)
	mux.HandleFunc("DELETE /api/v1/resumes/{id}", s.DeleteResume)
	mux.HandleFunc("POST /api/v1/resumes/{id}/open", s.OpenResume)
	mux.HandleFunc("POST /api/v1/resumes/{id}/save", s.SaveResume)
	mux.HandleFunc("GET /api/v1/settings", s.GetSettings)
	mux.HandleFunc("PATCH /api/v1/settings", s.UpdateSettings)
	mux.HandleFunc("POST /api/v1/data-dir/open", s.OpenDataDir)
	mux.HandleFunc("POST /api/v1/backup", s.SaveBackup)
	mux.HandleFunc("POST /api/v1/links/open", s.OpenLink)
	return s.syncAfterChanges(mux)
}
