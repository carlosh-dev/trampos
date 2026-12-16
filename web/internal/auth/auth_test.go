package auth

import (
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
)

const secret = "segredo-de-teste-com-mais-de-32-caracteres"

func TestPassword(t *testing.T) {
	h, err := HashPassword("senha-forte-123")
	if err != nil {
		t.Fatal(err)
	}
	if !CheckPassword(h, "senha-forte-123") {
		t.Error("senha correta foi recusada")
	}
	if CheckPassword(h, "senha-errada") {
		t.Error("senha errada foi aceita")
	}
	if CheckPassword("", "qualquer") {
		t.Error("hash vazio deveria sempre recusar")
	}
}

func TestTokenRoundTrip(t *testing.T) {
	tk, _ := NewTokens(secret, time.Hour)
	id := uuid.New()
	s, err := tk.Issue(id)
	if err != nil {
		t.Fatal(err)
	}
	got, err := tk.Parse(s)
	if err != nil || got != id {
		t.Fatalf("Parse = %v, %v; quero %v", got, err, id)
	}
}

func TestTokenRejects(t *testing.T) {
	tk, _ := NewTokens(secret, time.Hour)
	s, _ := tk.Issue(uuid.New())

	other, _ := NewTokens(strings.Repeat("x", 40), time.Hour)
	if _, err := other.Parse(s); err == nil {
		t.Error("token de outro segredo foi aceito")
	}

	expired, _ := NewTokens(secret, time.Hour)
	expired.now = func() time.Time { return time.Now().Add(-2 * time.Hour) }
	old, _ := expired.Issue(uuid.New())
	if _, err := tk.Parse(old); err == nil {
		t.Error("token expirado foi aceito")
	}

	// Token "alg: none" nunca pode passar.
	none := "eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiIxIiwiaXNzIjoidHJhbXBvcyJ9."
	if _, err := tk.Parse(none); err == nil {
		t.Error("token sem assinatura foi aceito")
	}
}

func TestShortSecret(t *testing.T) {
	if _, err := NewTokens("curto", time.Hour); err == nil {
		t.Error("segredo curto deveria ser recusado")
	}
}
