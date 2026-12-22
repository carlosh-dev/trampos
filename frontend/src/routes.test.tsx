import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createMemoryRouter, RouterProvider } from "react-router";

import { makeApplication, makeBoard } from "@/test/fixtures";
import { routes } from "./routes";

function open(path: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("fetch", async (path: string) => {
    if (path.endsWith("/resumes")) return Response.json({ resumes: [] });
    if (path.endsWith("/reminders")) return Response.json({ reminders: [], alertsBlocked: false });
    if (path.endsWith("/settings")) return Response.json({ settings: { interviewLead: 60, dataDir: "/dados/Trampos" } });
    return Response.json({ board: makeBoard([makeApplication()]) });
  });
});
afterEach(cleanup);

it("abre no quadro e navega pelo menu", async () => {
  const user = userEvent.setup();
  open("/");
  expect(await screen.findByRole("heading", { name: "Quadro de candidaturas" })).toBeTruthy();

  await user.click(screen.getByRole("link", { name: "Todas as candidaturas" }));
  expect(await screen.findByRole("table")).toBeTruthy();

  await user.click(screen.getByRole("link", { name: "Quadro" }));
  expect(screen.queryByRole("table")).toBeNull();
  expect(screen.getByRole("link", { name: "Quadro" }).getAttribute("aria-current")).toBe("page");

  await user.click(screen.getByRole("link", { name: "Currículos" }));
  expect(await screen.findByRole("heading", { name: "Currículos" })).toBeTruthy();

  await user.click(screen.getByRole("link", { name: "Empresas" }));
  expect(await screen.findByRole("region", { name: "Nimbus" })).toBeTruthy();

  await user.click(screen.getByRole("link", { name: "Métricas" }));
  expect(await screen.findByRole("region", { name: "Por origem" })).toBeTruthy();

  await user.click(screen.getByRole("link", { name: "Configurações" }));
  expect(await screen.findByText("/dados/Trampos")).toBeTruthy();
});
