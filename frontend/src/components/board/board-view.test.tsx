import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { SearchProvider, useSearch } from "@/components/layout/search";
import type { Board } from "@/lib/schemas";
import { makeApplication, makeBoard, makeInterview } from "@/test/fixtures";
import { BoardView } from "./board-view";

function SearchBox() {
  const { query, setQuery } = useSearch();
  return <input aria-label="busca" value={query} onChange={(e) => setQuery(e.target.value)} />;
}

/** Responde no lugar da API em Go. `null` deixa o quadro carregando para sempre. */
function renderBoard(board: Board | null) {
  const calls: { method: string; path: string; body: unknown }[] = [];
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    if (method !== "GET") calls.push({ method, path, body: JSON.parse(String(init?.body)) });
    if (path.endsWith("/resumes")) return Response.json({ resumes: [] });
    if (method === "POST") return Response.json({ application: makeApplication(calls.at(-1)?.body as object) }, { status: 201 });
    if (!board) return new Promise(() => {});
    return Response.json({ board });
  });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SearchProvider>
        <SearchBox />
        <BoardView />
      </SearchProvider>
    </QueryClientProvider>,
  );
  return calls;
}

beforeAll(() => {
  // O jsdom não tem ResizeObserver, que o dnd-kit usa para medir as colunas.
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(cleanup);

describe("quadro", () => {
  it("mostra que está carregando", () => {
    renderBoard(null);
    expect(screen.getByRole("status", { name: "Carregando o quadro" })).toBeTruthy();
  });

  it("orienta no primeiro uso e cria a candidatura", async () => {
    const user = userEvent.setup();
    const calls = renderBoard(makeBoard([]));
    await user.click(await screen.findByRole("button", { name: "Registrar a primeira" }));

    const dialog = within(screen.getByRole("dialog"));
    await user.click(dialog.getByRole("button", { name: "Criar candidatura" }));
    expect(dialog.getByText("Informe a empresa.")).toBeTruthy();
    expect(calls).toHaveLength(0);

    await user.type(dialog.getByLabelText("Empresa"), "Nimbus");
    await user.type(dialog.getByLabelText("Cargo"), "Dev Go");
    await user.click(dialog.getByRole("button", { name: "Criar candidatura" }));
    expect(calls).toMatchObject([{ method: "POST", path: "/api/v1/applications", body: { company: "Nimbus", role: "Dev Go" } }]);
  });

  it("pede uma coluna quando não há nenhuma", async () => {
    renderBoard({ ...makeBoard([]), columns: [] });
    expect(await screen.findByRole("button", { name: "Criar a primeira coluna" })).toBeTruthy();
  });

  it("destaca a entrevista próxima no card e no resumo", async () => {
    const soon = new Date(Date.now() + 5 * 3_600_000).toISOString();
    renderBoard(makeBoard([makeApplication({ company: "Itaú", interviews: [makeInterview(soon)] }), makeApplication({ position: 2000 })]));
    expect(await screen.findByText("Entrevista em 5h")).toBeTruthy();
    expect(screen.getByText(/próxima entrevista: Itaú/)).toBeTruthy();
  });

  it("avisa quando a busca não encontra nada e deixa limpar", async () => {
    const user = userEvent.setup();
    renderBoard(makeBoard([makeApplication()]));
    await screen.findByText("Nimbus");
    await user.type(screen.getByLabelText("busca"), "zzz");
    expect(screen.getByText("Nenhuma candidatura encontrada")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Limpar busca" }));
    expect(screen.getByText("Nimbus")).toBeTruthy();
  });
});
