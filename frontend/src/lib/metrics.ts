import type { Application, Board, Resume } from "@/lib/schemas";

const DAY = 24 * 60 * 60 * 1000;
export const WEEKS = 12;

/** Data em que a candidatura foi enviada ou, sem ela, em que foi registrada. */
const sentAt = (a: Application) => new Date(a.appliedAt ? `${a.appliedAt}T00:00` : a.createdAt);

export type Rate = { label: string; total: number; interviewed: number };

export function buildMetrics(board: Board, resumes: Resume[], now: number) {
  const all = board.columns.flatMap((c) => c.applications);
  const interviewed = all.filter((a) => a.interviews.length > 0);

  // Dias entre o envio e a primeira entrevista. Só conta quem tem a data de envio.
  const waits = interviewed
    .filter((a) => a.appliedAt)
    .map((a) => Math.round((startOfDay(new Date(a.interviews[0].at)) - startOfDay(sentAt(a))) / DAY))
    .filter((d) => d >= 0);

  const names = new Map(resumes.map((r) => [r.id, r.name]));
  return {
    total: all.length,
    interviewed: interviewed.length,
    averageWait: waits.length ? Math.round(waits.reduce((a, b) => a + b, 0) / waits.length) : null,
    weeks: perWeek(all, now),
    bySource: rates(all, (a) => a.source.trim() || "Não informada"),
    byResume: rates(all, (a) => (a.resumeId && names.get(a.resumeId)) || "Nenhum"),
  };
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Semanas de segunda a domingo, da mais antiga para a atual. */
function perWeek(all: Application[], now: number) {
  const today = new Date(now);
  const monday = (offset: number) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7) + offset * 7);
  return Array.from({ length: WEEKS }, (_, i) => {
    const start = monday(i - WEEKS + 1);
    const end = monday(i - WEEKS + 2);
    return { start, count: all.filter((a) => sentAt(a) >= start && sentAt(a) < end).length };
  });
}

/** Junta grafias que só mudam em maiúsculas, como "linkedin" e "LinkedIn". */
function rates(all: Application[], labelOf: (a: Application) => string): Rate[] {
  const groups = new Map<string, Rate>();
  for (const app of all) {
    const label = labelOf(app);
    const group = groups.get(label.toLowerCase()) ?? { label, total: 0, interviewed: 0 };
    group.total++;
    if (app.interviews.length > 0) group.interviewed++;
    groups.set(label.toLowerCase(), group);
  }
  return [...groups.values()].sort((a, b) => b.total - a.total || a.label.localeCompare(b.label));
}

export const percent = (part: number, total: number) => (total === 0 ? "—" : `${Math.round((part / total) * 100)}%`);
