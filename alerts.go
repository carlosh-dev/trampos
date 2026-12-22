package main

import (
	"context"
	"log/slog"
	"slices"
	"sync"

	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/services/notifications"

	"github.com/carlosh-dev/trampos/internal/httpapi"
)

// maxAlerts: o macOS guarda no máximo 64 avisos agendados por app.
const maxAlerts = 60

// alerts agenda os avisos no sistema. No Mac o próprio sistema guarda a agenda e avisa
// mesmo com o app fechado. No Windows o agendamento vive no processo, então o app
// precisa estar aberto.
type alerts struct {
	service *notifications.NotificationService

	mu      sync.Mutex
	ready   bool
	asked   bool
	blocked bool
	current []httpapi.Alert

	work sync.Mutex // um agendamento por vez
}

func newAlerts() *alerts { return &alerts{service: notifications.New()} }

// start roda depois que o app abriu. Sem o serviço de avisos o app segue funcionando.
func (a *alerts) start(onClick func()) {
	a.service.OnNotificationResponse(func(notifications.NotificationResult) { onClick() })
	err := a.service.ServiceStartup(context.Background(), application.ServiceOptions{})
	a.mu.Lock()
	defer a.mu.Unlock()
	if err != nil {
		slog.Error("avisos do sistema indisponíveis", "err", err)
		a.blocked = true
		return
	}
	a.ready = true
	if len(a.current) > 0 {
		go a.apply()
	}
}

func (a *alerts) set(list []httpapi.Alert) {
	list = list[:min(len(list), maxAlerts)]
	a.mu.Lock()
	defer a.mu.Unlock()
	if slices.Equal(a.current, list) {
		return // arrastar um card, por exemplo, não muda nenhum aviso
	}
	a.current = list
	if a.ready {
		go a.apply()
	}
}

func (a *alerts) isBlocked() bool {
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.blocked
}

// apply troca toda a agenda pela lista mais recente. A permissão do macOS só é pedida
// quando existe o que avisar.
func (a *alerts) apply() {
	a.work.Lock()
	defer a.work.Unlock()

	a.mu.Lock()
	list, asked := a.current, a.asked
	a.mu.Unlock()

	if len(list) > 0 && !asked {
		ok, err := a.service.RequestNotificationAuthorization()
		if err != nil {
			slog.Error("permissão de avisos", "err", err)
		}
		a.mu.Lock()
		a.asked, a.blocked = true, !ok
		list = a.current // pode ter mudado enquanto a pessoa respondia
		a.mu.Unlock()
	}
	if err := a.service.RemoveAllPendingNotifications(); err != nil {
		slog.Error("limpar avisos", "err", err)
	}
	for _, item := range list {
		if err := a.service.SendNotification(notifications.NotificationOptions{
			ID: item.ID, Title: item.Title, Body: item.Body,
			Schedule: &notifications.NotificationSchedule{At: item.At.Unix()},
		}); err != nil {
			slog.Error("agendar aviso", "err", err)
		}
	}
}
