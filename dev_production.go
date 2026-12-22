//go:build production

package main

import "net/http"

func startURL(http.Handler) string { return "/quadro/" }
