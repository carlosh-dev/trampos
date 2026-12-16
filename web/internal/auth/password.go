// Package auth cuida de senhas (bcrypt) e tokens JWT.
package auth

import (
	"errors"

	"golang.org/x/crypto/bcrypt"
)

const bcryptCost = 12

// dummyHash é usado quando o e-mail não existe, para o login levar o mesmo
// tempo nos dois casos e não revelar quais e-mails têm conta.
var dummyHash, _ = bcrypt.GenerateFromPassword([]byte("trampos-dummy-password"), bcryptCost)

func HashPassword(password string) (string, error) {
	h, err := bcrypt.GenerateFromPassword([]byte(password), bcryptCost)
	return string(h), err
}

// CheckPassword compara a senha com o hash. Com hash vazio, compara com um
// hash fictício e sempre retorna false.
func CheckPassword(hash, password string) bool {
	if hash == "" {
		_ = bcrypt.CompareHashAndPassword(dummyHash, []byte(password))
		return false
	}
	err := bcrypt.CompareHashAndPassword([]byte(hash), []byte(password))
	return err == nil && !errors.Is(err, bcrypt.ErrMismatchedHashAndPassword)
}
