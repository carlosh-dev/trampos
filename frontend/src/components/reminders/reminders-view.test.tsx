import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import { groupReminders } from "@/lib/reminders";
import type { Reminder } from "@/lib/schemas";
import { makeApplication, makeBoard } from "@/test/fixtures";
import { RemindersView } from "./reminders-view";

const makeReminder = (text: string, at: string, patch: Partial<Reminder> = {}): Reminder => ({
  id: crypto.randomUUID(),
  applicationId: null,
  text,
  at,
  doneAt: null,
  ...patch,
});
const inHours = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();

it("separa por urgência no fuso local", () => {
  const now = Date.parse("2026-12-22T15:00:00Z"); // 12h em São Paulo
  const groups = groupReminders(
    [
      makeReminder("atrasado", "2026-12-22T14:00:00Z"),
      makeReminder("hoje à noite", "2026-12-23T02:30:00Z"),
      makeReminder("amanhã", "2026-12-23T03:30:00Z"),
      makeReminder("feito antes", "2026-12-01T03:30:00Z", { doneAt: "2026-12-02T00:00:00Z" }),
      makeReminder("feito depois", "2026-12-01T03:30:00Z", { doneAt: "2026-12-03T00:00:00Z" }),
    ],
    now,
  );
  expect(Object.values(groups).map((g) => g.map((r) => r.text))).toEqual([["atrasado"], ["hoje à noite"], ["amanhã"], ["feito depois", "feito antes"]]);
});

function renderView(reminders: Reminder[], alertsBlocked = false) {
  const app = makeApplication({ company: "Itaú" });
  const calls: { method: string; path: string; body: unknown }[] = [];
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    if (method !== "GET") {
      calls.push({ method, path, body: JSON.parse(String(init?.body)) });
      return Response.json({ reminder: makeReminder("x", inHours(1)) });
    }
    if (path.endsWith("/resumes")) return Response.json({ resumes: [] });
    if (path.endsWith("/board")) return Response.json({ board: makeBoard([app]) });
    return Response.json({ reminders, alertsBlocked });
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RemindersView />
    </QueryClientProvider>,
  );
  return { calls, app };
}
afterEach(cleanup);

it("cria um lembrete ligado a uma candidatura", async () => {
  const user = userEvent.setup();
  const { calls, app } = renderView([]);
  expect(await screen.findByText("Nenhum lembrete")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Novo lembrete" }));
  const dialog = within(screen.getByRole("dialog"));
  await user.click(dialog.getByRole("button", { name: "Criar lembrete" }));
  expect(dialog.getByText("Escreva o que lembrar.")).toBeTruthy();
  expect(dialog.getByText("Informe a data e a hora.")).toBeTruthy();

  await user.type(dialog.getByLabelText("Lembrar de"), "Responder o RH");
  await user.type(dialog.getByLabelText("Data e hora"), "2026-12-30T10:00");
  await user.selectOptions(dialog.getByLabelText("Candidatura (opcional)"), "Itaú: Dev");
  await user.click(dialog.getByRole("button", { name: "Criar lembrete" }));
  expect(calls).toMatchObject([
    { method: "POST", path: "/api/v1/reminders", body: { text: "Responder o RH", at: "2026-12-30T13:00:00.000Z", applicationId: app.id } },
  ]);
});

it("conclui um atrasado e mostra quando o sistema bloqueia os avisos", async () => {
  const user = userEvent.setup();
  const reminder = makeReminder("Entregar o teste", inHours(-2));
  const { calls } = renderView([reminder], true);
  const overdue = within(await screen.findByRole("region", { name: "Atrasados" }));
  await user.click(overdue.getByRole("checkbox", { name: "Concluir: Entregar o teste" }));
  expect(calls).toMatchObject([{ method: "PATCH", path: `/api/v1/reminders/${reminder.id}`, body: { done: true } }]);
  expect(screen.getByText(/não está deixando o Trampos avisar/)).toBeTruthy();
});
