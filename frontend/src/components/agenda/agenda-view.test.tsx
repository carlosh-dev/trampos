import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SearchProvider } from "@/components/layout/search";
import { buildAgenda, countdown } from "@/lib/agenda";
import type { Application } from "@/lib/schemas";
import { makeApplication, makeBoard } from "@/test/fixtures";
import { AgendaView } from "./agenda-view";

// Terça-feira, 22 de dezembro, 12h em São Paulo.
const now = Date.parse("2026-12-22T15:00:00Z");
const at = (iso: string, patch: Partial<Application> = {}) => makeApplication({ nextInterviewAt: iso, ...patch });

describe("buildAgenda", () => {
  it("agrupa por dia no fuso local e separa as passadas", () => {
    const { days, past } = buildAgenda(
      makeBoard([
        at("2026-12-24T17:00:00Z", { company: "Quinta" }),
        at("2026-12-23T02:30:00Z", { company: "Hoje à noite" }), // 23h30 do dia 22 em São Paulo
        at("2026-12-23T13:00:00Z", { company: "Amanhã" }),
        at("2026-12-22T14:30:00Z", { company: "Começou" }),
        at("2026-12-10T14:00:00Z", { company: "Antiga" }),
        at("2026-12-22T13:00:00Z", { company: "De manhã" }),
        makeApplication({ company: "Sem data" }),
      ]),
      now,
    );
    expect(days.map((d) => [d.label, d.interviews.map((i) => i.app.company)])).toEqual([
      ["Hoje, terça-feira, 22 de dezembro", ["Começou", "Hoje à noite"]],
      ["Amanhã, quarta-feira, 23 de dezembro", ["Amanhã"]],
      ["Quinta-feira, 24 de dezembro", ["Quinta"]],
    ]);
    expect(past.map((i) => i.app.company)).toEqual(["De manhã", "Antiga"]);
  });

  it("conta quanto falta", () => {
    const inMinutes = (m: number) => countdown(new Date(now + m * 60_000), now);
    expect([-10, 0, 45, 300, 1500].map(inMinutes)).toEqual(["Começou há 10 min", "Começa agora", "Em 45 min", "Em 5h", ""]);
  });
});

function renderAgenda(applications: Application[]) {
  vi.stubGlobal("fetch", async (path: string) =>
    Response.json(path.endsWith("/resumes") ? { resumes: [] } : { board: makeBoard(applications) }),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <SearchProvider>
          <AgendaView />
        </SearchProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("tela da agenda", () => {
  afterEach(cleanup);

  it("mostra a entrevista com o link e abre os detalhes", async () => {
    const user = userEvent.setup();
    const soon = new Date(Date.now() + 45 * 60_000).toISOString();
    renderAgenda([at(soon, { company: "Itaú", role: "Dev Go", interviewUrl: "https://meet.example/abc" })]);
    expect(await screen.findByText("1 entrevista marcada")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Entrar na entrevista: Itaú" }).getAttribute("href")).toBe("https://meet.example/abc");
    await user.click(screen.getByRole("button", { name: /Dev Go/ }));
    expect(within(screen.getByRole("complementary", { name: "Detalhes: Itaú" })).getByText("Próxima entrevista")).toBeTruthy();
  });

  it("explica o que fazer quando não há entrevistas", async () => {
    renderAgenda([makeApplication()]);
    expect(await screen.findByText("Nenhuma entrevista marcada")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ir para o quadro" })).toBeTruthy();
  });
});
