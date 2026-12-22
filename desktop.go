package main

import (
	"path/filepath"
	"strings"

	"github.com/wailsapp/wails/v3/pkg/application"

	"github.com/carlosh-dev/trampos/internal/httpapi"
)

// desktop liga a API às janelas de arquivo e aos programas padrão do sistema.
type desktop struct {
	app    *application.App
	window *application.WebviewWindow
	alerts *alerts
}

func (d *desktop) PickResume() (string, error) {
	return picked(d.app.Dialog.OpenFile().
		SetTitle("Escolher currículo").
		CanChooseFiles(true).
		AddFilter("Documentos", "*"+strings.Join(httpapi.ResumeExtensions, ";*")).
		AttachToWindow(d.window).
		PromptForSingleSelection())
}

func (d *desktop) PickSavePath(fileName string) (string, error) {
	dialog := d.app.Dialog.SaveFile().SetFilename(fileName).CanCreateDirectories(true).AttachToWindow(d.window)
	if ext := filepath.Ext(fileName); ext != "" {
		dialog.AddFilter("Documento", "*"+ext)
	}
	return picked(dialog.PromptForSingleSelection())
}

// picked trata cancelar como caminho vazio em todos os sistemas. No Windows o
// Wails devolve um erro, de um pacote interno, que só dá para reconhecer pelo texto.
func picked(path string, err error) (string, error) {
	if err != nil && err.Error() == "cancelled by user" {
		return "", nil
	}
	return path, err
}

func (d *desktop) OpenFile(path string) error { return openFile(path) }

func (d *desktop) OpenURL(url string) error { return d.app.Browser.OpenURL(url) }

func (d *desktop) ScheduleAlerts(list []httpapi.Alert) { d.alerts.set(list) }

func (d *desktop) AlertsBlocked() bool { return d.alerts.isBlocked() }
