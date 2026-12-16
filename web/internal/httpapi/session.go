package httpapi

import (
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
)

// CookieName é o cookie httpOnly que guarda o JWT. O proxy do Next.js lê o mesmo nome.
const CookieName = "trampos_session"

// isHTTPS considera o proxy da Vercel, que termina o TLS e repassa X-Forwarded-Proto.
func isHTTPS(r *http.Request) bool {
	return r.TLS != nil || strings.EqualFold(r.Header.Get("X-Forwarded-Proto"), "https")
}

func (s *Server) setSession(w http.ResponseWriter, r *http.Request, token string) {
	http.SetCookie(w, &http.Cookie{
		Name:     CookieName,
		Value:    token,
		Path:     "/",
		MaxAge:   int(s.tokens.TTL() / time.Second),
		HttpOnly: true,
		Secure:   isHTTPS(r),
		SameSite: http.SameSiteLaxMode,
	})
}

func (s *Server) clearSession(w http.ResponseWriter, r *http.Request) {
	http.SetCookie(w, &http.Cookie{
		Name:     CookieName,
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
		Secure:   isHTTPS(r),
		SameSite: http.SameSiteLaxMode,
	})
}

// authenticate lê o cookie de sessão ou o cabeçalho "Authorization: Bearer <token>"
// e devolve o id do usuário. Quando falha, já escreve a resposta 401 e devolve false.
func (s *Server) authenticate(w http.ResponseWriter, r *http.Request) (uuid.UUID, bool) {
	token := ""
	if c, err := r.Cookie(CookieName); err == nil {
		token = c.Value
	} else if h := r.Header.Get("Authorization"); strings.HasPrefix(h, "Bearer ") {
		token = strings.TrimPrefix(h, "Bearer ")
	}
	if token == "" {
		writeError(w, http.StatusUnauthorized, "Faça login para continuar.")
		return uuid.Nil, false
	}
	id, err := s.tokens.Parse(token)
	if err != nil {
		s.clearSession(w, r)
		writeError(w, http.StatusUnauthorized, "Sua sessão expirou. Faça login de novo.")
		return uuid.Nil, false
	}
	return id, true
}
