// POST /api/v1/applications: cria uma candidatura.
package route

import (
	"net/http"

	"github.com/carlosh-dev/trampos/web/internal/httpapi"
)

func POST(w http.ResponseWriter, r *http.Request) {
	httpapi.Default().CreateApplication(w, r)
}
