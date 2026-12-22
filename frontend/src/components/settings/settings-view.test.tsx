import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import { SettingsView } from "./settings-view";

afterEach(cleanup);

it("troca a antecedência e volta ao valor salvo quando a API recusa", async () => {
  let lead = 60;
  vi.stubGlobal("fetch", async (_: string, init?: RequestInit) => {
    if (init?.method === "PATCH") {
      const next = JSON.parse(String(init.body)).interviewLead;
      if (next === 0) return Response.json({ error: "Falhou" }, { status: 500 });
      lead = next;
    }
    return Response.json({ settings: { interviewLead: lead, dataDir: "/dados" } });
  });
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SettingsView />
    </QueryClientProvider>,
  );
  const select = await screen.findByLabelText<HTMLSelectElement>("Avisar antes das entrevistas");
  expect(select.value).toBe("60");
  await user.selectOptions(select, "1 dia antes");
  await vi.waitFor(() => expect(lead).toBe(1440));
  expect(select.value).toBe("1440");
  await user.selectOptions(select, "Não avisar");
  expect(await screen.findByText("Não foi possível salvar: Falhou")).toBeTruthy();
  expect(select.value).toBe("1440");
});
