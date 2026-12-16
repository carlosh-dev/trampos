// POST /api/v1/auth/logout: apaga o cookie de sessão.
package route

import (
	"net/http"

	"github.com/carlosh-dev/trampos/web/internal/httpapi"
)

func POST(w http.ResponseWriter, r *http.Request) {
	httpapi.Default().Logout(w, r)
}
