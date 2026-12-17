// GET /api/v1/board: quadro do usuário com colunas e candidaturas.
package route

import (
	"net/http"

	"github.com/carlosh-dev/trampos/web/internal/httpapi"
)

func GET(w http.ResponseWriter, r *http.Request) {
	httpapi.Default().GetBoard(w, r)
}
