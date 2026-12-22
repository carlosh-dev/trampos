import { buildAgenda } from "@/lib/agenda";
import type { Application, Board, Column } from "@/lib/schemas";

const DAY = 24 * 60 * 60 * 1000;
export const STALE_DAYS = 14;

export type StaleApplication = { app: Application; column: Column; days: number };

/** Números e listas do Painel, tirados do quadro que já está carregado. */
export function buildDashboard(board: Board, now: number) {
  const all = board.columns.flatMap((c) => c.applications);
  const { days } = buildAgenda(board, now);

  // A última coluna é o fim do processo, então o que está nela não conta como parado.
  const stale: StaleApplication[] = board.columns
    .slice(0, -1)
    .flatMap((column) =>
      column.applications.map((app) => ({ app, column, days: Math.floor((now - Date.parse(app.updatedAt)) / DAY) })),
    )
    .filter(({ app, days }) => days >= STALE_DAYS && !(app.nextInterviewAt && Date.parse(app.nextInterviewAt) > now))
    .sort((a, b) => b.days - a.days);

  return {
    total: all.length,
    addedThisWeek: all.filter((a) => now - Date.parse(a.createdAt) < 7 * DAY).length,
    interviews: days.flatMap((d) => d.interviews),
    stale,
    stages: board.columns.map((column) => ({ column, count: column.applications.length })),
  };
}
