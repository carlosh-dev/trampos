import type { Application, Board, Column } from "@/lib/schemas";

export type Company = { name: string; items: { app: Application; column: Column }[] };

const key = (name: string) => name.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

/** Agrupa por nome, sem diferenciar acentos nem maiúsculas, em ordem alfabética. */
export function groupByCompany(board: Board, matches: (app: Application) => boolean): Company[] {
  const groups = new Map<string, Company>();
  for (const column of board.columns) {
    for (const app of column.applications) {
      if (!matches(app)) continue;
      const group = groups.get(key(app.company)) ?? { name: app.company, items: [] };
      group.items.push({ app, column });
      groups.set(key(app.company), group);
    }
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}
