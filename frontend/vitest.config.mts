import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    // Datas são mostradas no fuso de quem usa; fixo aqui para os testes darem igual em qualquer máquina.
    env: { TZ: "America/Sao_Paulo" },
  },
});
