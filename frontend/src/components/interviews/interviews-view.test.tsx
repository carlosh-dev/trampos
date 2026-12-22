import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { SearchProvider } from "@/components/layout/search";
import type { Application } from "@/lib/schemas";
import { makeApplication, makeBoard, makeInterview } from "@/test/fixtures";
import { InterviewsView } from "./interviews-view";

const inDays = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();

function renderView(applications: Application[]) {
  const calls: { method: string; path: string; body: unknown }[] = [];
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    if (method !== "GET") calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : null });
    if (method === "DELETE") return new Response(null, { status: 204 });
    if (method !== "GET") return Response.json({ interview: makeInterview(inDays(1)) });
    return Response.json(path.endsWith("/resumes") ? { resumes: [] } : { board: makeBoard(applications) });
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <SearchProvider>
          <InterviewsView />
        </SearchProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return calls;
}
afterEach(cleanup);

it("mostra o histórico por processo e destaca a próxima", async () => {
  renderView([
    makeApplication({ company: "Antiga", interviews: [makeInterview(inDays(-20))] }),
    makeApplication({
      company: "Itaú",
      interviews: [makeInterview(inDays(-5), { title: "RH", notes: "Foi bem" }), makeInterview(inDays(2), { title: "Técnica", url: "https://meet.example/1" })],
    }),
    makeApplication({ company: "Sem entrevista" }),
  ]);
  expect(await screen.findByText("3 entrevistas em 2 processos")).toBeTruthy();
  const [first, second] = screen.getAllByRole("region");
  expect(second.getAttribute("aria-label")).toBe("Dev em Antiga");
  const [rh, tecnica] = within(first).getAllByRole("listitem");
  expect(within(rh).getByText("Foi bem")).toBeTruthy();
  expect(within(tecnica).getByText("Próxima entrevista")).toBeTruthy();
  expect(within(first).getAllByRole("link")).toHaveLength(1);
});

it("adiciona uma entrevista e pede a data", async () => {
  const user = userEvent.setup();
  const app = makeApplication({ interviews: [makeInterview(inDays(-5))] });
  const calls = renderView([app]);
  await user.click(await screen.findByRole("button", { name: "Adicionar" }));
  const dialog = within(screen.getByRole("dialog"));
  await user.type(dialog.getByLabelText("Etapa ou tipo"), "Final");
  await user.click(dialog.getByRole("button", { name: "Adicionar" }));
  expect(dialog.getByText("Informe a data e a hora.")).toBeTruthy();

  await user.type(dialog.getByLabelText("Data e hora"), "2026-12-30T10:00");
  await user.click(dialog.getByRole("button", { name: "Adicionar" }));
  expect(calls).toMatchObject([{ method: "POST", path: `/api/v1/applications/${app.id}/interviews`, body: { title: "Final", url: "" } }]);
});

it("só exclui depois de confirmar", async () => {
  const user = userEvent.setup();
  const interview = makeInterview(inDays(-5), { title: "RH" });
  const calls = renderView([makeApplication({ interviews: [interview] })]);
  await user.click(await screen.findByRole("button", { name: /RH/ }));
  await user.click(screen.getByRole("button", { name: "Excluir" }));
  expect(calls).toHaveLength(0);
  await user.click(screen.getByRole("button", { name: "Confirmar exclusão" }));
  expect(calls).toMatchObject([{ method: "DELETE", path: `/api/v1/interviews/${interview.id}` }]);
});
