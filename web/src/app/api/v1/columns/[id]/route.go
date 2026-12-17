// PATCH e DELETE /api/v1/columns/{id}: edita, reordena ou apaga uma coluna vazia.
package route

import (
	"net/http"

	"github.com/carlosh-dev/trampos/web/internal/httpapi"
)

func PATCH(w http.ResponseWriter, r *http.Request) {
	httpapi.Default().UpdateColumn(w, r)
}

func DELETE(w http.ResponseWriter, r *http.Request) {
	httpapi.Default().DeleteColumn(w, r)
}
