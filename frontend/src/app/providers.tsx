"use client";

import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { z } from "zod";

import { api } from "@/lib/api";

/** Links externos abrem no navegador padrão, porque a janela do app não tem abas. */
function useExternalLinks() {
  useEffect(() => {
    function onClick(e: MouseEvent) {
      const link = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[target="_blank"]');
      if (!link) return;
      e.preventDefault();
      api("/links/open", z.null(), { method: "POST", body: JSON.stringify({ url: link.href }) }).catch(console.error);
    }
    // auxclick cobre o botão do meio do mouse.
    document.addEventListener("click", onClick);
    document.addEventListener("auxclick", onClick);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("auxclick", onClick);
    };
  }, []);
}

export function Providers({ children }: { children: React.ReactNode }) {
  useExternalLinks();
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: 1 },
        },
      }),
  );

  return (
    <QueryClientProvider client={client}>
      {children}
      <ReactQueryDevtools buttonPosition="bottom-left" />
    </QueryClientProvider>
  );
}
