// Package config carrega variáveis de ambiente de arquivos .env em desenvolvimento.
package config

import (
	"log/slog"
	"os"

	"github.com/joho/godotenv"
)

// LoadEnv lê o .env da pasta atual e da pasta pai (a raiz do repositório,
// já que os comandos rodam de dentro de api/). Variáveis já definidas no
// terminal têm prioridade e nunca são sobrescritas. Sem .env (como na
// Vercel), não faz nada.
func LoadEnv() {
	for _, path := range []string{".env", "../.env"} {
		if _, err := os.Stat(path); err != nil {
			continue
		}
		if err := godotenv.Load(path); err != nil {
			slog.Warn("não foi possível ler o arquivo de ambiente", "path", path, "err", err)
			continue
		}
		slog.Info("variáveis carregadas do arquivo", "path", path)
	}
}
