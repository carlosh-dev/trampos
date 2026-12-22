//go:build !windows

package main

import (
	"os/exec"
	"runtime"
)

// openFile abre o arquivo no programa padrão. Usa o caminho, e não uma URL
// file://, para aceitar qualquer caractere no nome.
func openFile(path string) error {
	if runtime.GOOS == "darwin" {
		return exec.Command("open", path).Run()
	}
	return exec.Command("xdg-open", path).Run()
}
