import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: {
    // O Wails abre a janela nesta porta; se estiver ocupada, é melhor falhar do que trocar.
    strictPort: true,
    // Em desenvolvimento a API em Go escuta nesta porta (dev.go). No app final o Wails atende /api.
    proxy: { "/api": "http://127.0.0.1:9246" },
  },
  // Os arquivos são lidos do próprio executável, então um pacote só não atrasa a abertura.
  build: { chunkSizeWarningLimit: 1000 },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    // Datas são mostradas no fuso de quem usa; fixo aqui para os testes darem igual em qualquer máquina.
    env: { TZ: "America/Sao_Paulo" },
  },
});
