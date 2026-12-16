// POST /api/v1/auth/login: confere a senha e grava o cookie de sessão.
package route

import (
	"net/http"

	"github.com/carlosh-dev/trampos/web/internal/httpapi"
)

func POST(w http.ResponseWriter, r *http.Request) {
	httpapi.Default().Login(w, r)
}
