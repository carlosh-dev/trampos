import { Video } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";

import { ApplicationDialog } from "@/components/board/application-dialog";
import { DetailPanel } from "@/components/board/detail-panel";
import { FormError } from "@/components/form/form-field";
import { EmptyState } from "@/components/layout/empty-state";
import { matchesSearch, useSearch } from "@/components/layout/search";
import { Button } from "@/components/ui/button";
import { buildAgenda, countdown, useNow, type Interview } from "@/lib/agenda";
import { useBoard } from "@/lib/board";
import { shortWhen } from "@/lib/format";
import type { Board } from "@/lib/schemas";
import { cn } from "@/lib/utils";

const time = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });

export function AgendaView() {
  const { data: board, isPending, error, refetch } = useBoard();
  const { query, setQuery } = useSearch();
  const now = useNow();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const agenda = useMemo(() => board && buildAgenda(search(board, query), now), [board, query, now]);
  const selected = board?.columns.flatMap((c) => c.applications).find((a) => a.id === selectedId) ?? null;
  const upcoming = agenda?.days.reduce((n, d) => n + d.interviews.length, 0) ?? 0;
  const empty = agenda && upcoming === 0 && agenda.past.length === 0;

  const row = (interview: Interview, past = false) => (
    <InterviewRow
      key={interview.app.id}
      interview={interview}
      now={now}
      past={past}
      selected={interview.app.id === selectedId}
      onOpen={() => setSelectedId(interview.app.id)}
    />
  );

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-4 px-5 pt-[18px] pb-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Agenda de entrevistas</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          {!agenda
            ? "Carregando…"
            : `${upcoming} ${upcoming === 1 ? "entrevista marcada" : "entrevistas marcadas"}${query.trim() ? ` para “${query.trim()}”` : ""}`}
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-3">
          <FormError message={`Não foi possível carregar a agenda: ${error.message}`} />
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Tentar de novo
          </Button>
        </div>
      )}

      {isPending && (
        <div role="status" aria-label="Carregando a agenda" className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-[10px] bg-card" />
          ))}
        </div>
      )}

      {agenda && (
        <div className="flex min-h-0 flex-1 gap-3">
          {empty && query.trim() ? (
            <EmptyState title="Nenhuma entrevista encontrada" text={`Nenhuma candidatura com entrevista bate com “${query.trim()}”.`}>
              <Button variant="outline" onClick={() => setQuery("")}>
                Limpar busca
              </Button>
            </EmptyState>
          ) : empty ? (
            <EmptyState
              title="Nenhuma entrevista marcada"
              text="Preencha a data da próxima entrevista em uma candidatura e ela aparece aqui."
            >
              <Button asChild variant="outline">
                <Link to="/quadro">Ir para o quadro</Link>
              </Button>
            </EmptyState>
          ) : (
            <div className="flex min-w-0 flex-1 flex-col gap-4">
              {upcoming === 0 && <p className="text-[13px] text-muted-foreground">Nenhuma entrevista pela frente.</p>}
              {agenda.days.map((day) => (
                <Section key={day.key} title={day.label}>
                  {day.interviews.map((i) => row(i))}
                </Section>
              ))}
              {agenda.past.length > 0 && <Section title="Já aconteceram">{agenda.past.map((i) => row(i, true))}</Section>}
            </div>
          )}
          {selected && (
            <DetailPanel
              app={selected}
              column={board?.columns.find((c) => c.id === selected.columnId)}
              onClose={() => setSelectedId(null)}
              onEdit={() => setEditing(true)}
            />
          )}
        </div>
      )}

      {board && <ApplicationDialog open={editing} onOpenChange={setEditing} columns={board.columns} app={selected} />}
    </main>
  );
}

const search = (board: Board, query: string): Board => ({
  ...board,
  columns: board.columns.map((c) => ({ ...c, applications: c.applications.filter((a) => matchesSearch(a, query)) })),
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-1.5">
      <h2 className="text-[12.5px] text-muted-foreground">{title}</h2>
      <ul className="overflow-hidden rounded-[10px] border border-sidebar-border bg-card">{children}</ul>
    </section>
  );
}

function InterviewRow({
  interview: { app, column, at },
  now,
  past,
  selected,
  onOpen,
}: {
  interview: Interview;
  now: number;
  past: boolean;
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
        <span className={cn("w-16 shrink-0 text-[13px] whitespace-nowrap tabular-nums", past ? "text-muted-foreground" : "font-medium")}>
          {past ? shortWhen(app.nextInterviewAt!, now) : time.format(at)}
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
