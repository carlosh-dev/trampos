import { expect, it } from "vitest";

import { groupByCompany } from "@/lib/companies";
import { buildMetrics, percent } from "@/lib/metrics";
import { makeApplication, makeBoard, makeInterview } from "@/test/fixtures";

const now = Date.parse("2026-12-22T15:00:00Z"); // terça, 12h em São Paulo

it("calcula taxas e tempo até a primeira entrevista", () => {
  const cv = { id: crypto.randomUUID(), name: "CV Go", fileName: "cv.pdf", size: 1, applications: 1, createdAt: "2026-12-01T00:00:00Z" };
  const m = buildMetrics(
    makeBoard([
      // 23h30 de 11/12 em São Paulo: 10 dias depois do envio, não 11.
      makeApplication({ source: "LinkedIn", appliedAt: "2026-12-01", resumeId: cv.id, interviews: [makeInterview("2026-12-12T02:30:00Z"), makeInterview("2026-12-20T14:00:00Z")] }),
      makeApplication({ source: "linkedin ", appliedAt: "2026-12-01" }),
      makeApplication({ source: "", interviews: [makeInterview("2026-12-30T14:00:00Z")] }),
    ]),
    [cv],
    now,
  );
  expect(m).toMatchObject({ total: 3, interviewed: 2, averageWait: 10 });
  expect(m.bySource).toEqual([
    { label: "LinkedIn", total: 2, interviewed: 1 },
    { label: "Não informada", total: 1, interviewed: 1 },
  ]);
  expect(m.byResume.map((r) => r.label)).toEqual(["Nenhum", "CV Go"]);
  expect(percent(2, 3)).toBe("67%");
});

it("conta por semana de segunda a domingo, no fuso local", () => {
  const { weeks } = buildMetrics(
    makeBoard([
      makeApplication({ appliedAt: "2026-12-21" }), // segunda desta semana
      makeApplication({ appliedAt: "2026-12-20" }), // domingo passado
      makeApplication({ createdAt: "2026-12-21T02:30:00Z" }), // ainda domingo em São Paulo
      makeApplication({ appliedAt: "2026-01-01" }), // fora da janela
    ]),
    [],
    now,
  );
  expect(weeks).toHaveLength(12);
  expect(weeks.slice(-2).map((w) => [w.start.getDate(), w.count])).toEqual([[14, 2], [21, 1]]);
  expect(weeks.reduce((n, w) => n + w.count, 0)).toBe(3);
});

it("junta a mesma empresa escrita de formas diferentes", () => {
  const board = makeBoard([makeApplication({ company: "Nubank" }), makeApplication({ company: "Itaú" }), makeApplication({ company: "ITAU " })]);
  expect(groupByCompany(board, () => true).map((c) => [c.name, c.items.length])).toEqual([["Itaú", 2], ["Nubank", 1]]);
});
