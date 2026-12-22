//go:build !production

package main

import (
	"log/slog"
	"net/http"
	"os"
)

// devAPIAddr é onde a API escuta em desenvolvimento, só na própria máquina.
// O mesmo endereço está em frontend/next.config.ts.
const devAPIAddr = "127.0.0.1:9246"

// startURL faz a janela abrir direto o servidor do Next.js em desenvolvimento,
// porque a recarga automática usa WebSocket, que não passa pelo servidor interno do
// Wails. O Next.js repassa /api para a API em Go. O app final não abre porta nenhuma.
func startURL(api http.Handler) string {
	dev := os.Getenv("FRONTEND_DEVSERVER_URL")
	if dev == "" {
		return "/quadro/"
	}
	go func() {
		if err := http.ListenAndServe(devAPIAddr, api); err != nil {
			slog.Error("API de desenvolvimento", "err", err)
		}
	}()
	return dev + "/quadro/"
}
