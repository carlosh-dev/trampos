package httpapi

import (
	"cmp"
	"context"
	"log/slog"
	"net/http"
	"slices"
	"time"
)

// interviewLead é a antecedência do aviso de cada entrevista.
const interviewLead = time.Hour

// Alert é um aviso do sistema com hora marcada.
type Alert struct {
	ID, Title, Body string
	At              time.Time
}

// alerts lista os avisos que ainda vão acontecer, em ordem.
func (s *Server) alerts(ctx context.Context, now time.Time) ([]Alert, error) {
	reminders, err := s.q.ListPendingReminders(ctx, now.UTC().Format(time.RFC3339))
	if err != nil {
		return nil, err
	}
	interviews, err := s.q.ListUpcomingInterviews(ctx, now.Add(interviewLead).UTC().Format(time.RFC3339))
	if err != nil {
		return nil, err
	}
	out := []Alert{}
	for _, r := range reminders {
		at, err := time.Parse(time.RFC3339, r.At)
		if err != nil {
			return nil, err
		}
		a := Alert{ID: "lembrete-" + r.ID, Title: "Lembrete", Body: r.Text, At: at}
		if r.Company != nil {
			a.Title += ": " + *r.Company
		}
		out = append(out, a)
	}
	for _, i := range interviews {
		at, err := time.Parse(time.RFC3339, i.At)
		if err != nil {
			return nil, err
		}
		a := Alert{ID: "entrevista-" + i.ID, Title: "Entrevista em 1 hora: " + i.Company, Body: i.Role, At: at.Add(-interviewLead)}
		if i.Title != "" {
			a.Body = i.Title + ", " + i.Role
		}
		out = append(out, a)
	}
	slices.SortStableFunc(out, func(a, b Alert) int { return cmp.Compare(a.At.Unix(), b.At.Unix()) })
	return out, nil
}

// SyncAlerts entrega ao sistema a lista atual de avisos.
func (s *Server) SyncAlerts(ctx context.Context) {
	list, err := s.alerts(ctx, time.Now())
	if err != nil {
		slog.Error("montar avisos", "err", err)
		return
	}
	s.desktop.ScheduleAlerts(list)
}

// syncAfterChanges refaz os avisos depois de qualquer escrita. Excluir ou renomear
// uma candidatura também muda avisos, então é mais seguro não escolher rota por rota.
func (s *Server) syncAfterChanges(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		next.ServeHTTP(w, r)
		if r.Method != http.MethodGet {
			s.SyncAlerts(context.WithoutCancel(r.Context()))
		}
	})
}
