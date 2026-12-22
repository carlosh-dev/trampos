// Trampos é um app desktop (macOS e Windows) para acompanhar candidaturas.
// A interface é o front React exportado em frontend/dist, a API é um handler Go
// no mesmo processo e os dados ficam num banco SQLite do próprio usuário.
package main

import (
	"context"
	"embed"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strings"

	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/events"

	"github.com/carlosh-dev/trampos/internal/db"
	"github.com/carlosh-dev/trampos/internal/httpapi"
)

//go:embed all:frontend/dist
var assets embed.FS

func main() {
	if err := run(); err != nil {
		slog.Error("o Trampos não conseguiu abrir", "err", err)
		os.Exit(1)
	}
}

func run() error {
	var window *application.WebviewWindow
	desk := &desktop{alerts: newAlerts()}
	var api http.Handler
	showWindow := func() {
		if window != nil {
			window.Restore()
			window.Focus()
		}
	}

	// A instância única é conferida aqui, antes de abrir o banco: uma segunda
	// cópia do app só traz a janela existente para a frente e termina.
	app := application.New(application.Options{
		Name:        "Trampos",
		Description: "Organize e acompanhe suas candidaturas",
		LogLevel:    slog.LevelWarn,
		Assets: application.AssetOptions{
			Handler: application.AssetFileServerFS(assets),
			Middleware: func(next http.Handler) http.Handler {
				return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
					if strings.HasPrefix(r.URL.Path, "/api/") {
						api.ServeHTTP(w, r)
						return
					}
					next.ServeHTTP(w, r)
				})
			},
		},
		SingleInstance: &application.SingleInstanceOptions{
			UniqueID:               "dev.carlosh.trampos",
			OnSecondInstanceLaunch: func(application.SecondInstanceData) { showWindow() },
		},
		Mac: application.MacOptions{ApplicationShouldTerminateAfterLastWindowClosed: true},
	})
	desk.app = app

	dir, err := dataDir()
	if err != nil {
		return fail(app, err)
	}
	conn, err := db.Open(context.Background(), filepath.Join(dir, "trampos.db"))
	if err != nil {
		return fail(app, fmt.Errorf("abrir o banco em %s: %w", dir, err))
	}
	defer conn.Close()
	// No Mac o processo termina sem voltar de app.Run, então o defer não roda.
	// Fechar o banco junta tudo em trampos.db, que assim pode ser copiado.
	app.OnShutdown(func() { _ = conn.Close() })

	// Cópias abertas para leitura na sessão anterior.
	tempDir := filepath.Join(dir, "abertos")
	_ = os.RemoveAll(tempDir)
	server := httpapi.NewServer(conn, desk, dir, tempDir)
	api = httpapi.Routes(server)
	app.Event.OnApplicationEvent(events.Common.ApplicationStarted, func(*application.ApplicationEvent) {
		server.SyncAlerts(context.Background())
		desk.alerts.start(showWindow)
	})

	if runtime.GOOS == "darwin" {
		// No Mac, copiar e colar só funcionam com o menu Editar. No Windows não há barra de menu.
		menu := app.NewMenu()
		menu.AddRole(application.AppMenu)
		menu.AddRole(application.EditMenu)
		menu.AddRole(application.WindowMenu)
		app.Menu.Set(menu)
	}
	window = app.Window.NewWithOptions(application.WebviewWindowOptions{
		Title:            "Trampos",
		Width:            1360,
		Height:           840,
		MinWidth:         900,
		MinHeight:        600,
		BackgroundColour: application.NewRGB(10, 10, 11),
		URL:              startURL(api),
	})
	desk.window = window

	return app.Run()
}

// dataDir devolve a pasta de dados do usuário, criando se preciso:
// ~/Library/Application Support/Trampos no Mac e %AppData%\Trampos no Windows.
// TRAMPOS_DATA_DIR troca o lugar, útil em desenvolvimento.
func dataDir() (string, error) {
	dir := os.Getenv("TRAMPOS_DATA_DIR")
	if dir == "" {
		base, err := os.UserConfigDir()
		if err != nil {
			return "", err
		}
		dir = filepath.Join(base, "Trampos")
	}
	dir, err := filepath.Abs(dir)
	if err != nil {
		return "", err
	}
	return dir, os.MkdirAll(dir, 0o700)
}

// fail mostra o erro numa janela, porque um app aberto pelo ícone não tem terminal.
func fail(app *application.App, cause error) error {
	app.Event.OnApplicationEvent(events.Common.ApplicationStarted, func(*application.ApplicationEvent) {
		d := app.Dialog.Error().SetTitle("O Trampos não conseguiu abrir").SetMessage(cause.Error())
		d.AddButton("Fechar").SetAsDefault().OnClick(app.Quit)
		d.Show()
	})
	if err := app.Run(); err != nil {
		return err
	}
	return cause
}
