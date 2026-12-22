package httpapi

import (
	"context"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"

	"github.com/carlosh-dev/trampos/internal/db"
)

// fakeDesktop responde no lugar das janelas do sistema e anota o que foi aberto.
type fakeDesktop struct {
	pick, save  string
	dataDir     string
	openedFiles []string
	openedURLs  []string
	alerts      []Alert
}

func (f *fakeDesktop) PickResume() (string, error)         { return f.pick, nil }
func (f *fakeDesktop) PickSavePath(string) (string, error) { return f.save, nil }
func (f *fakeDesktop) OpenFile(p string) error             { f.openedFiles = append(f.openedFiles, p); return nil }
func (f *fakeDesktop) OpenURL(u string) error              { f.openedURLs = append(f.openedURLs, u); return nil }

func (f *fakeDesktop) ScheduleAlerts(list []Alert) { f.alerts = list }
func (f *fakeDesktop) AlertsBlocked() bool         { return false }

func newTestApp(t *testing.T) (http.Handler, *fakeDesktop) {
	t.Helper()
	dir := t.TempDir()
	conn, err := db.Open(context.Background(), filepath.Join(dir, "trampos.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { conn.Close() })
	d := &fakeDesktop{dataDir: dir}
	return Routes(NewServer(conn, d, dir, filepath.Join(dir, "abertos"))), d
}

func newTestServer(t *testing.T) http.Handler {
	h, _ := newTestApp(t)
	return h
}

func do(t *testing.T, h http.Handler, method, path, body string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}
