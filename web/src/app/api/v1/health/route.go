// GET /api/v1/health: status da API e do banco.
package route

import (
	"net/http"

	"github.com/carlosh-dev/trampos/web/internal/httpapi"
)

func GET(w http.ResponseWriter, r *http.Request) {
	httpapi.Default().Health(w, r)
}
