// POST /api/v1/columns: cria uma coluna no fim do quadro.
package route

import (
	"net/http"

	"github.com/carlosh-dev/trampos/web/internal/httpapi"
)

func POST(w http.ResponseWriter, r *http.Request) {
	httpapi.Default().CreateColumn(w, r)
}
