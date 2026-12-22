import { useEffect, useState } from "react";

import { isUpcoming } from "@/lib/format";
import type { Application, Board, Column, Interview } from "@/lib/schemas";

const MINUTE = 60_000;

export type AgendaItem = { app: Application; column: Column; interview: Interview; at: Date };
export type AgendaDay = { key: string; label: string; items: AgendaItem[] };

/** Entrevistas que ainda não passaram, agrupadas por dia. */
export function buildAgenda(board: Board, now: number): AgendaDay[] {
  const items: AgendaItem[] = board.columns
    .flatMap((column) =>
      column.applications.flatMap((app) => app.interviews.map((interview) => ({ app, column, interview, at: new Date(interview.at) }))),
    )
    .filter((i) => isUpcoming(i.interview.at, now))
    .sort((a, b) => a.at.getTime() - b.at.getTime());

  const days: AgendaDay[] = [];
  for (const item of items) {
    const key = item.at.toDateString();
    if (days.at(-1)?.key !== key) days.push({ key, label: dayLabel(item.at, now), items: [] });
    days.at(-1)!.items.push(item);
  }
  return days;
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
