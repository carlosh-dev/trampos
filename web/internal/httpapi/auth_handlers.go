package httpapi

import (
	"errors"
	"net/http"
	"net/mail"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/carlosh-dev/trampos/web/internal/auth"
	"github.com/carlosh-dev/trampos/web/internal/db/store"
)

type userResponse struct {
	ID        string    `json:"id"`
	Email     string    `json:"email"`
	Name      string    `json:"name"`
	CreatedAt time.Time `json:"createdAt"`
}

func toUser(u store.User) userResponse {
	return userResponse{ID: u.ID.String(), Email: u.Email, Name: u.Name, CreatedAt: u.CreatedAt.Time}
}

// Colunas criadas no cadastro. O usuário pode renomear, reordenar e apagar depois.
var defaultColumns = []struct{ name, color string }{
	{"Interesse", "#8B8B93"},
	{"Aplicado", "#60A5FA"},
	{"Entrevista", "#FBBF24"},
	{"Oferta", "#4ADE80"},
	{"Encerrado", "#55555C"},
}

type credentials struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

// validate aplica as mesmas regras do esquema zod do front (web/src/lib/schemas.ts).
func (c *credentials) validate(requireName bool) map[string]string {
	errs := map[string]string{}
	c.Name = strings.TrimSpace(c.Name)
	c.Email = strings.ToLower(strings.TrimSpace(c.Email))

	if requireName && c.Name == "" {
		errs["name"] = "Informe seu nome."
	} else if utf8.RuneCountInString(c.Name) > 80 {
		errs["name"] = "Use no máximo 80 caracteres."
	}
	if addr, err := mail.ParseAddress(c.Email); err != nil || addr.Address != c.Email || len(c.Email) > 254 {
		errs["email"] = "Informe um e-mail válido."
	}
	if n := len(c.Password); n < 8 {
		errs["password"] = "A senha precisa ter ao menos 8 caracteres."
	} else if n > 72 { // limite do bcrypt, em bytes
		errs["password"] = "A senha pode ter no máximo 72 caracteres."
	}
	return errs
}

func (s *Server) Register(w http.ResponseWriter, r *http.Request) {
	if !s.ready(w) {
		return
	}
	var in credentials
	if !decodeJSON(w, r, &in) {
		return
	}
	if errs := in.validate(true); len(errs) > 0 {
		writeFieldErrors(w, errs)
		return
	}

	hash, err := auth.HashPassword(in.Password)
	if err != nil {
		internalError(w, r, err)
		return
	}

	ctx := r.Context()
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		internalError(w, r, err)
		return
	}
	defer tx.Rollback(ctx) //nolint:errcheck // sem efeito depois do Commit
	q := s.q.WithTx(tx)

	user, err := q.CreateUser(ctx, store.CreateUserParams{Email: in.Email, Name: in.Name, PasswordHash: hash})
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			writeFieldErrors(w, map[string]string{"email": "Já existe uma conta com este e-mail."})
			return
		}
		internalError(w, r, err)
		return
	}
	board, err := q.CreateBoard(ctx, store.CreateBoardParams{UserID: user.ID, Name: "Minhas candidaturas"})
	if err != nil {
		internalError(w, r, err)
		return
	}
	for i, c := range defaultColumns {
		_, err := q.CreateColumn(ctx, store.CreateColumnParams{
			BoardID: board.ID, Name: c.name, Color: c.color, Position: float64(i+1) * 1000,
		})
		if err != nil {
			internalError(w, r, err)
			return
		}
	}
	if err := tx.Commit(ctx); err != nil {
		internalError(w, r, err)
		return
	}

	s.startSession(w, r, user, http.StatusCreated)
}

func (s *Server) Login(w http.ResponseWriter, r *http.Request) {
	if !s.ready(w) {
		return
	}
	var in credentials
	if !decodeJSON(w, r, &in) {
		return
	}
	if errs := in.validate(false); errs["email"] != "" || in.Password == "" {
		writeError(w, http.StatusUnauthorized, "E-mail ou senha incorretos.")
		return
	}

	user, err := s.q.GetUserByEmail(r.Context(), in.Email)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		internalError(w, r, err)
		return
	}
	// Com usuário inexistente, PasswordHash é "" e a checagem roda contra um hash fictício.
	if !auth.CheckPassword(user.PasswordHash, in.Password) {
		writeError(w, http.StatusUnauthorized, "E-mail ou senha incorretos.")
		return
	}

	s.startSession(w, r, user, http.StatusOK)
}

func (s *Server) startSession(w http.ResponseWriter, r *http.Request, user store.User, status int) {
	token, err := s.tokens.Issue(user.ID)
	if err != nil {
		internalError(w, r, err)
		return
	}
	s.setSession(w, r, token)
	writeJSON(w, status, map[string]any{"user": toUser(user)})
}

func (s *Server) Logout(w http.ResponseWriter, r *http.Request) {
	s.clearSession(w, r)
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) Me(w http.ResponseWriter, r *http.Request) {
	if !s.ready(w) {
		return
	}
	id, ok := s.authenticate(w, r)
	if !ok {
		return
	}
	user, err := s.q.GetUserByID(r.Context(), id)
	if errors.Is(err, pgx.ErrNoRows) {
		s.clearSession(w, r)
		writeError(w, http.StatusUnauthorized, "Faça login para continuar.")
		return
	}
	if err != nil {
		internalError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"user": toUser(user)})
}
