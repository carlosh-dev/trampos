import { useEffect, useState } from "react";

import type { Application, Board, Column } from "@/lib/schemas";

const MINUTE = 60_000;
/** Depois do horário, a entrevista ainda fica na lista por uma hora, para quem entra atrasado achar o link. */
const ONGOING = 60 * MINUTE;

export type Interview = { app: Application; column: Column; at: Date };
export type AgendaDay = { key: string; label: string; interviews: Interview[] };

/** Separa as entrevistas em próximas, agrupadas por dia, e passadas, da mais recente para a mais antiga. */
export function buildAgenda(board: Board, now: number): { days: AgendaDay[]; past: Interview[] } {
  const all = board.columns
    .flatMap((column) =>
      column.applications.flatMap((app) => (app.nextInterviewAt ? [{ app, column, at: new Date(app.nextInterviewAt) }] : [])),
    )
    .sort((a, b) => a.at.getTime() - b.at.getTime());

  const days: AgendaDay[] = [];
  for (const interview of all.filter((i) => i.at.getTime() > now - ONGOING)) {
    const key = interview.at.toDateString();
    if (days.at(-1)?.key !== key) days.push({ key, label: dayLabel(interview.at, now), interviews: [] });
    days.at(-1)!.interviews.push(interview);
  }
  return { days, past: all.filter((i) => i.at.getTime() <= now - ONGOING).reverse() };
}

const weekday = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" });

/** "Hoje, terça-feira, 22 de dezembro" */
function dayLabel(date: Date, now: number) {
  const today = new Date(now);
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const text = weekday.format(date);
  if (date.toDateString() === today.toDateString()) return `Hoje, ${text}`;
  if (date.toDateString() === tomorrow.toDateString()) return `Amanhã, ${text}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "Em 45 min", "Em 5h" ou "Começou há 10 min". Vazio quando falta um dia ou mais. */
export function countdown(at: Date, now: number) {
  const minutes = Math.round((at.getTime() - now) / MINUTE);
  if (minutes < 0) return `Começou há ${-minutes} min`;
  if (minutes === 0) return "Começa agora";
  if (minutes < 60) return `Em ${minutes} min`;
  return minutes < 24 * 60 ? `Em ${Math.round(minutes / 60)}h` : "";
}

/** Hora atual, renovada a cada meio minuto: o app costuma ficar aberto o dia todo. */
export function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), MINUTE / 2);
    return () => clearInterval(timer);
  }, []);
  return now;
}
