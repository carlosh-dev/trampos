import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";

import { useDetails } from "@/components/board/use-details";
import { FormError } from "@/components/form/form-field";
import { EmptyState } from "@/components/layout/empty-state";
import { matchesSearch, useSearch } from "@/components/layout/search";
import { Button } from "@/components/ui/button";
import { useNow } from "@/lib/agenda";
import { useBoard } from "@/lib/board";
import type { Application, Board } from "@/lib/schemas";
import { InterviewDialog, type InterviewTarget } from "./interview-dialog";
import { InterviewList } from "./interview-list";

/** Candidaturas que já têm entrevista, da que teve ou terá a mais recente para a mais antiga. */
function processes(board: Board, query: string) {
  const last = (app: Application) => app.interviews.at(-1)!.at;
  return board.columns
    .flatMap((column) => column.applications.map((app) => ({ app, column })))
    .filter(({ app }) => app.interviews.length > 0 && matchesSearch(app, query))
    .sort((a, b) => last(b.app).localeCompare(last(a.app)));
}

export function InterviewsView() {
  const { data: board, isPending, error, refetch } = useBoard();
  const { query, setQuery } = useSearch();
  const now = useNow();
  const details = useDetails(board);
  const [target, setTarget] = useState<InterviewTarget | null>(null);
  const list = useMemo(() => board && processes(board, query), [board, query]);
  const total = list?.reduce((n, { app }) => n + app.interviews.length, 0) ?? 0;

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-4 px-5 pt-[18px] pb-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Entrevistas</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          {!list
            ? "Carregando…"
            : `${total} ${total === 1 ? "entrevista" : "entrevistas"} em ${list.length} ${list.length === 1 ? "processo" : "processos"}`}
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-3">
          <FormError message={`Não foi possível carregar as entrevistas: ${error.message}`} />
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Tentar de novo
          </Button>
        </div>
      )}

      {isPending && (
        <div role="status" aria-label="Carregando as entrevistas" className="flex flex-col gap-3">
          {[0, 1].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-[12px] bg-card" />
          ))}
        </div>
      )}

      {list && (
        <div className="flex min-h-0 flex-1 gap-3">
          {list.length > 0 ? (
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              {list.map(({ app, column }) => (
                <section key={app.id} aria-label={`${app.role} em ${app.company}`} className="flex flex-col gap-2.5 rounded-[12px] border border-sidebar-border bg-card p-3">
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={() => details.open(app.id)} className="min-w-0 flex-1 cursor-pointer text-left hover:underline">
                      <span className="block truncate text-sm font-medium">{app.role}</span>
                      <span className="block truncate text-[12.5px] text-muted-foreground">{app.company}</span>
                    </button>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-[12.5px] text-muted-foreground">
                      <span className="size-1.5 rounded-full" style={{ background: column.color }} />
                      {column.name}
                    </span>
                    <Button size="sm" variant="outline" onClick={() => setTarget({ app, interview: null })}>
                      <Plus /> Adicionar
                    </Button>
                  </div>
                  <InterviewList app={app} now={now} onEdit={(interview) => setTarget({ app, interview })} />
                </section>
              ))}
            </div>
          ) : query.trim() ? (
            <EmptyState title="Nenhuma entrevista encontrada" text={`Nenhuma candidatura com entrevista bate com “${query.trim()}”.`}>
              <Button variant="outline" onClick={() => setQuery("")}>
                Limpar busca
              </Button>
            </EmptyState>
          ) : (
            <EmptyState title="Nenhuma entrevista ainda" text="Abra uma candidatura no quadro e adicione a primeira entrevista. O histórico de cada processo fica aqui.">
              <Button asChild variant="outline">
                <Link to="/quadro">Ir para o quadro</Link>
              </Button>
            </EmptyState>
          )}
          {details.panel}
        </div>
      )}
      <InterviewDialog target={target} onClose={() => setTarget(null)} />
    </main>
  );
}
