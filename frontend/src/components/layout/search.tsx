import { createContext, useContext, useEffect, useRef, useState } from "react";

import type { Application } from "@/lib/schemas";

type SearchState = { query: string; setQuery: (q: string) => void; inputRef: React.RefObject<HTMLInputElement | null> };

const SearchContext = createContext<SearchState | null>(null);

/** Busca da barra lateral, compartilhada com o quadro. ⌘K / Ctrl+K foca o campo. */
export function SearchProvider({ children }: { children: React.ReactNode }) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return <SearchContext value={{ query, setQuery, inputRef }}>{children}</SearchContext>;
}

export function useSearch() {
  const ctx = useContext(SearchContext);
  if (!ctx) throw new Error("useSearch precisa de <SearchProvider>");
  return ctx;
}

const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Procura em empresa, cargo, requisitos, origem, observações e entrevistas, sem diferenciar acentos. */
export function matchesSearch(app: Application, query: string) {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const text = normalize([app.company, app.role, app.source, app.notes, ...app.requirements, ...app.interviews.flatMap((i) => [i.title, i.notes])].join(" "));
  return terms.every((t) => text.includes(t));
}
