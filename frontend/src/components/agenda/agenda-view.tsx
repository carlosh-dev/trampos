import { useMemo } from "react";
import { Link } from "react-router";

import { useDetails } from "@/components/board/use-details";
import { FormError } from "@/components/form/form-field";
import { ListSection } from "@/components/layout/list-section";
import { EmptyState } from "@/components/layout/empty-state";
import { matchesSearch, useSearch } from "@/components/layout/search";
import { Button } from "@/components/ui/button";
import { buildAgenda, useNow } from "@/lib/agenda";
import { useBoard } from "@/lib/board";
import type { Board } from "@/lib/schemas";
import { InterviewRow } from "./interview-row";

export function AgendaView() {
  const { data: board, isPending, error, refetch } = useBoard();
  const { query, setQuery } = useSearch();
  const now = useNow();
  const details = useDetails(board);

  const agenda = useMemo(() => board && buildAgenda(search(board, query), now), [board, query, now]);
  const upcoming = agenda?.reduce((n, d) => n + d.items.length, 0) ?? 0;
  const empty = agenda && upcoming === 0;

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
            <EmptyState title="Nenhuma entrevista encontrada" text={`Nenhuma entrevista marcada bate com “${query.trim()}”.`}>
              <Button variant="outline" onClick={() => setQuery("")}>
                Limpar busca
              </Button>
            </EmptyState>
          ) : empty ? (
            <EmptyState
              title="Nenhuma entrevista marcada"
              text="Abra uma candidatura no quadro e adicione uma entrevista. As que já aconteceram ficam em Entrevistas."
            >
              <Button asChild variant="outline">
                <Link to="/quadro">Ir para o quadro</Link>
              </Button>
            </EmptyState>
          ) : (
            <div className="flex min-w-0 flex-1 flex-col gap-4">
              {agenda.map((day) => (
                <ListSection key={day.key} title={day.label}>
                  {day.items.map((item) => (
                    <InterviewRow
                      key={item.interview.id}
                      item={item}
                      now={now}
                      selected={item.app.id === details.selectedId}
                      onOpen={() => details.open(item.app.id)}
                    />
                  ))}
                </ListSection>
              ))}
            </div>
          )}
          {details.panel}
        </div>
      )}
    </main>
  );
}

const search = (board: Board, query: string): Board => ({
  ...board,
  columns: board.columns.map((c) => ({ ...c, applications: c.applications.filter((a) => matchesSearch(a, query)) })),
});
