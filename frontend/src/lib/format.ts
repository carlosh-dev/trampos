import type { Application, Interview } from "@/lib/schemas";

const DAY = 24 * 60 * 60 * 1000;
/** Depois do horário, a entrevista ainda conta como próxima por uma hora, para quem entra atrasado achar o link. */
const ONGOING = 60 * 60 * 1000;

const weekdayTime = new Intl.DateTimeFormat("pt-BR", { weekday: "short", hour: "2-digit", minute: "2-digit" });
const dayMonth = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short" });
const full = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

const clean = (s: string) => s.replace(/\./g, "").replace(/^\w/, (c) => c.toUpperCase());

/** "Qui 14:00" até a próxima semana, "18 dez" depois disso. */
export function shortWhen(iso: string, now = Date.now()) {
  const d = new Date(iso);
  const diff = d.getTime() - now;
  return clean(diff > -ONGOING && diff < 6 * DAY ? weekdayTime.format(d).replace(",", "") : dayMonth.format(d));
}

/** "Qui, 18 de dez. às 14:00" */
export function fullWhen(iso: string) {
  return clean(full.format(new Date(iso)).replace(/, (\d{2}:\d{2})$/, " às $1"));
}

/** Data AAAA-MM-DD (sem fuso) para "10 dez". */
export function shortDate(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return dayMonth.format(new Date(y, m - 1, d)).replace(/\./g, "");
}

export function relativeDays(iso: string, now = Date.now()) {
  const days = Math.floor((now - new Date(iso).getTime()) / DAY);
  if (days <= 0) return "Salva hoje";
  if (days === 1) return "Salva ontem";
  return `Salva há ${days} dias`;
}

export function isUpcoming(iso: string, now = Date.now()) {
  return new Date(iso).getTime() > now - ONGOING;
}

/** As entrevistas vêm em ordem de data, então a primeira que não passou é a próxima. */
export function nextInterview(app: Application, now = Date.now()): Interview | undefined {
  return app.interviews.find((i) => isUpcoming(i.at, now));
}

/** Entrevista nos próximos 2 dias vira alerta no card. */
export function interviewAlert(app: Application, now = Date.now()) {
  const next = nextInterview(app, now);
  if (!next) return null;
  const diff = new Date(next.at).getTime() - now;
  if (diff < 0) return "Entrevista começou";
  if (diff > 2 * DAY) return null;
  const hours = Math.round(diff / (60 * 60 * 1000));
  return hours < 24 ? `Entrevista em ${Math.max(hours, 1)}h` : "Entrevista amanhã";
}

/** Valor para <input type="datetime-local"> no fuso do navegador. */
export function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 1536 vira "2 KB"; 2411724 vira "2,3 MB". */
export function fileSize(bytes: number) {
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function hostname(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
