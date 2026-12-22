import { useMemo } from "react";
import { Link } from "react-router";

import { useDetails } from "@/components/board/use-details";
import { FormError } from "@/components/form/form-field";
import { EmptyState } from "@/components/layout/empty-state";
import { ListSection } from "@/components/layout/list-section";
import { matchesSearch, useSearch } from "@/components/layout/search";
import { Button } from "@/components/ui/button";
import { useNow } from "@/lib/agenda";
import { useBoard } from "@/lib/board";
import { groupByCompany } from "@/lib/companies";
import { nextInterview, relativeDays, shortDate, shortWhen } from "@/lib/format";
import type { Application } from "@/lib/schemas";
import { cn } from "@/lib/utils";

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function CompaniesView() {
  const { data: board, isPending, error, refetch } = useBoard();
  const { query, setQuery } = useSearch();
  const now = useNow();
  const details = useDetails(board);
  const companies = useMemo(() => board && groupByCompany(board, (a) => matchesSearch(a, query)), [board, query]);
  const total = companies?.reduce((n, c) => n + c.items.length, 0) ?? 0;

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-4 px-5 pt-[18px] pb-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Empresas</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          {companies ? `${count(companies.length, "empresa", "empresas")}, ${count(total, "candidatura", "candidaturas")}` : "Carregando…"}
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-3">
          <FormError message={`Não foi possível carregar as empresas: ${error.message}`} />
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Tentar de novo
          </Button>
        </div>
      )}
      {isPending && (
        <div role="status" aria-label="Carregando as empresas" className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-[10px] bg-card" />
          ))}
        </div>
      )}

      {companies && (
        <div className="flex min-h-0 flex-1 gap-3">
          {companies.length > 0 ? (
            <div className="flex min-w-0 flex-1 flex-col gap-4">
              {companies.map((c) => (
                <ListSection
                  key={c.name}
                  title={c.name}
                  action={c.items.length > 1 && <span className="text-[12.5px] text-muted-foreground">{c.items.length} candidaturas</span>}
                >
                  {c.items.map(({ app, column }) => (
                    <li key={app.id} className={cn("border-sidebar-border not-first:border-t hover:bg-accent/50", app.id === details.selectedId && "bg-accent")}>
                      <button
                        type="button"
                        onClick={() => details.open(app.id)}
                        className="flex w-full cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                      >
                        <span className="min-w-0 flex-1 truncate text-sm font-medium">{app.role}</span>
                        <When app={app} now={now} />
                        <span className="inline-flex shrink-0 items-center gap-1.5 text-[12.5px] text-muted-foreground">
                          <span className="size-1.5 rounded-full" style={{ background: column.color }} />
                          {column.name}
                        </span>
                      </button>
                    </li>
                  ))}
                </ListSection>
              ))}
            </div>
          ) : query.trim() ? (
            <EmptyState title="Nenhuma empresa encontrada" text={`Nenhuma candidatura bate com “${query.trim()}”.`}>
              <Button variant="outline" onClick={() => setQuery("")}>
                Limpar busca
              </Button>
            </EmptyState>
          ) : (
            <EmptyState title="Nenhuma empresa ainda" text="As empresas aparecem aqui quando você registra uma candidatura.">
              <Button asChild variant="outline">
                <Link to="/quadro">Ir para o quadro</Link>
              </Button>
            </EmptyState>
          )}
          {details.panel}
        </div>
      )}
    </main>
  );
}

function When({ app, now }: { app: Application; now: number }) {
  const next = nextInterview(app, now);
  if (next) return <span className="shrink-0 text-[12.5px] text-warning">Entrevista: {shortWhen(next.at, now)}</span>;
  return (
    <span className="shrink-0 text-[12.5px] text-muted-foreground">
      {app.appliedAt ? `Aplicada em ${shortDate(app.appliedAt)}` : relativeDays(app.createdAt, now)}
    </span>
  );
}
