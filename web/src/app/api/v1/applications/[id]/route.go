// PATCH e DELETE /api/v1/applications/{id}: edita, move ou apaga uma candidatura.
package route

import (
	"net/http"

	"github.com/carlosh-dev/trampos/web/internal/httpapi"
)

func PATCH(w http.ResponseWriter, r *http.Request) {
	httpapi.Default().UpdateApplication(w, r)
}

func DELETE(w http.ResponseWriter, r *http.Request) {
	httpapi.Default().DeleteApplication(w, r)
}
