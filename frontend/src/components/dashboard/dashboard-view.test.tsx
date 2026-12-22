import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { buildDashboard } from "@/lib/dashboard";
import type { Application, Board } from "@/lib/schemas";
import { columnId, makeApplication, makeBoard, makeInterview } from "@/test/fixtures";
import { DashboardView } from "./dashboard-view";

const daysAgo = (days: number, now = Date.now()) => new Date(now - days * 86_400_000).toISOString();

/** Duas etapas; as candidaturas de `closed` ficam na última. */
function twoStages(open: Application[], closed: Application[] = []): Board {
  const board = makeBoard(open);
  board.columns.push({ ...board.columns[0], id: crypto.randomUUID(), name: "Encerrado", position: 2000, applications: closed });
  return board;
}

describe("buildDashboard", () => {
  const now = Date.parse("2026-12-22T15:00:00Z");
  const app = (company: string, updated: number, patch: Partial<Application> = {}) =>
    makeApplication({ company, createdAt: daysAgo(30, now), updatedAt: daysAgo(updated, now), ...patch });

  it("lista as paradas da mais antiga para a mais nova, sem as encerradas nem as com entrevista marcada", () => {
    const data = buildDashboard(
      twoStages(
        [
          app("Quinze", 15),
          app("Vinte", 20),
          app("Recente", 13),
          app("Com entrevista", 20, { interviews: [makeInterview(daysAgo(16, now)), makeInterview(daysAgo(-3, now))] }),
          app("Entrevista passada", 16, { interviews: [makeInterview(daysAgo(16, now))] }),
        ],
        [app("Encerrada", 60)],
      ),
      now,
    );
    expect(data.stale.map((s) => [s.app.company, s.days])).toEqual([["Vinte", 20], ["Entrevista passada", 16], ["Quinze", 15]]);
    expect(data.interviews.map((i) => i.app.company)).toEqual(["Com entrevista"]);
    expect(data.stages.map((s) => s.count)).toEqual([5, 1]);
  });

  it("conta as novas dos últimos 7 dias", () => {
    const board = twoStages([app("Nova", 1, { createdAt: daysAgo(6, now) }), app("Velha", 1, { createdAt: daysAgo(8, now) })]);
    expect(buildDashboard(board, now)).toMatchObject({ total: 2, addedThisWeek: 1 });
  });
});

describe("tela do Painel", () => {
  afterEach(cleanup);

  function renderDashboard(board: Board) {
    vi.stubGlobal("fetch", async (path: string) => Response.json(path.endsWith("/resumes") ? { resumes: [] } : { board }));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <DashboardView />
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }

  it("mostra os números e abre uma candidatura parada", async () => {
    const user = userEvent.setup();
    renderDashboard(twoStages([makeApplication({ company: "Loft", columnId, updatedAt: daysAgo(20) })]));
    const stale = within(await screen.findByRole("region", { name: "Paradas há 14 dias ou mais" }));
    await user.click(stale.getByRole("button", { name: /Loft/ }));
    expect(screen.getByRole("complementary", { name: "Detalhes: Loft" })).toBeTruthy();
    expect(screen.getByText("Nenhuma entrevista marcada.")).toBeTruthy();
  });

  it("orienta quando não há candidaturas", async () => {
    renderDashboard(makeBoard([]));
    expect(await screen.findByText("Ainda não há o que mostrar")).toBeTruthy();
  });
});
