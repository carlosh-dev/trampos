import { buildAgenda } from "@/lib/agenda";
import { nextInterview } from "@/lib/format";
import type { Application, Board, Column } from "@/lib/schemas";

const DAY = 24 * 60 * 60 * 1000;
export const STALE_DAYS = 14;

export type StaleApplication = { app: Application; column: Column; days: number };

/** Números e listas do Painel, tirados do quadro que já está carregado. */
export function buildDashboard(board: Board, now: number) {
  const all = board.columns.flatMap((c) => c.applications);

  // A última coluna é o fim do processo, então o que está nela não conta como parado.
  const stale: StaleApplication[] = board.columns
    .slice(0, -1)
    .flatMap((column) =>
      column.applications.map((app) => ({ app, column, days: Math.floor((now - Date.parse(app.updatedAt)) / DAY) })),
    )
    .filter(({ app, days }) => days >= STALE_DAYS && !nextInterview(app, now))
    .sort((a, b) => b.days - a.days);

  return {
    total: all.length,
    addedThisWeek: all.filter((a) => now - Date.parse(a.createdAt) < 7 * DAY).length,
    interviews: buildAgenda(board, now).flatMap((d) => d.items),
    stale,
    stages: board.columns.map((column) => ({ column, count: column.applications.length })),
  };
}
