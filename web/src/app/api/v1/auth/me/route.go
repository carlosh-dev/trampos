// GET /api/v1/auth/me: devolve o usuário logado.
package route

import (
	"net/http"

	"github.com/carlosh-dev/trampos/web/internal/httpapi"
)

func GET(w http.ResponseWriter, r *http.Request) {
	httpapi.Default().Me(w, r)
}
