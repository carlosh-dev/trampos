// POST /api/v1/auth/register: cria a conta, o quadro e as colunas padrão.
package route

import (
	"net/http"

	"github.com/carlosh-dev/trampos/web/internal/httpapi"
)

func POST(w http.ResponseWriter, r *http.Request) {
	httpapi.Default().Register(w, r)
}
