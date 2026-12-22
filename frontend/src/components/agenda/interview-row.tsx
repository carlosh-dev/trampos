import { Video } from "lucide-react";

import { Button } from "@/components/ui/button";
import { countdown, type Interview } from "@/lib/agenda";
import { shortWhen } from "@/lib/format";
import { cn } from "@/lib/utils";

const time = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });

/** `when` troca o horário por outro texto, para listas que não são separadas por dia. */
export function InterviewRow({
  interview: { app, column, at },
  now,
  past = false,
  when,
  selected,
  onOpen,
}: {
  interview: Interview;
  now: number;
  past?: boolean;
  when?: string;
  selected: boolean;
  onOpen: () => void;
}) {
  return (
    <li className={cn("flex items-center gap-3 border-sidebar-border pr-3 not-first:border-t hover:bg-accent/50", selected && "bg-accent")}>
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-[10px] py-2.5 pl-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <span className={cn("w-[72px] shrink-0 text-[13px] whitespace-nowrap tabular-nums", past ? "text-muted-foreground" : "font-medium")}>
          {when ?? (past ? shortWhen(app.nextInterviewAt!, now) : time.format(at))}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{app.role}</span>
          <span className="block truncate text-[12.5px] text-muted-foreground">{app.company}</span>
        </span>
        {!past && <span className="shrink-0 text-xs text-warning">{countdown(at, now)}</span>}
        <span className="inline-flex shrink-0 items-center gap-1.5 text-[12.5px] text-muted-foreground">
          <span className="size-1.5 rounded-full" style={{ background: column.color }} />
          {column.name}
        </span>
      </button>
      {!past && app.interviewUrl && (
        <Button asChild size="sm" variant="outline">
          <a href={app.interviewUrl} target="_blank" rel="noreferrer" aria-label={`Entrar na entrevista: ${app.company}`}>
            <Video /> Entrar
          </a>
        </Button>
      )}
    </li>
  );
}
