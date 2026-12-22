import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createHashRouter, RouterProvider } from "react-router";

import "./globals.css";
import { Providers } from "./providers";
import { routes } from "./routes";

// A rota fica depois do # porque o app serve arquivos, sem um servidor que
// devolva o index.html para qualquer endereço.
const router = createHashRouter(routes);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Providers>
      <RouterProvider router={router} />
    </Providers>
  </StrictMode>,
);
