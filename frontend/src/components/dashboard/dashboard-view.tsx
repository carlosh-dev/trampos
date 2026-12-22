import { useMemo } from "react";
import { Link } from "react-router";

import { InterviewRow } from "@/components/agenda/interview-row";
import { useDetails } from "@/components/board/use-details";
import { FormError } from "@/components/form/form-field";
import { EmptyState } from "@/components/layout/empty-state";
import { ListSection } from "@/components/layout/list-section";
import { Button } from "@/components/ui/button";
import { useNow } from "@/lib/agenda";
import { useBoard } from "@/lib/board";
import { buildDashboard, STALE_DAYS, type StaleApplication } from "@/lib/dashboard";
import { shortWhen } from "@/lib/format";
import type { Column } from "@/lib/schemas";
import { cn } from "@/lib/utils";

const LIMIT = 5;

export function DashboardView() {
  const { data: board, isPending, error, refetch } = useBoard();
  const now = useNow();
  const details = useDetails(board);
  const data = useMemo(() => board && buildDashboard(board, now), [board, now]);

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-4 px-5 pt-[18px] pb-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Painel</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">Como está a sua busca hoje.</p>
      </div>

      {error && (
        <div className="flex items-center gap-3">
          <FormError message={`Não foi possível carregar o painel: ${error.message}`} />
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Tentar de novo
          </Button>
        </div>
      )}

      {isPending && (
        <div role="status" aria-label="Carregando o painel" className="grid grid-cols-4 gap-2.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[74px] animate-pulse rounded-[10px] bg-card" />
          ))}
        </div>
      )}

      {data && data.total === 0 && (
        <EmptyState title="Ainda não há o que mostrar" text="Registre sua primeira candidatura e o resumo aparece aqui.">
          <Button asChild variant="outline">
            <Link to="/quadro">Ir para o quadro</Link>
          </Button>
        </EmptyState>
      )}

      {data && data.total > 0 && (
        <div className="flex min-h-0 flex-1 gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <dl className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
              <Stat label="Candidaturas" value={data.total} />
              <Stat label="Novas em 7 dias" value={data.addedThisWeek} />
              <Stat label="Entrevistas marcadas" value={data.interviews.length} />
              <Stat label={`Paradas há ${STALE_DAYS}+ dias`} value={data.stale.length} />
            </dl>

            <ListSection title="Próximas entrevistas" action={<More to="/agenda">Ver agenda</More>}>
              {data.interviews.slice(0, LIMIT).map((interview) => (
                <InterviewRow
                  key={interview.app.id}
                  interview={interview}
                  now={now}
                  when={interview.at.getTime() > now ? shortWhen(interview.app.nextInterviewAt!, now) : undefined}
                  selected={interview.app.id === details.selectedId}
                  onOpen={() => details.open(interview.app.id)}
                />
              ))}
              {data.interviews.length === 0 && <Nothing>Nenhuma entrevista marcada.</Nothing>}
            </ListSection>

            <Stages stages={data.stages} />

            <ListSection title={`Paradas há ${STALE_DAYS} dias ou mais`}>
              {data.stale.slice(0, LIMIT).map((item) => (
                <StaleRow
                  key={item.app.id}
                  item={item}
                  selected={item.app.id === details.selectedId}
                  onOpen={() => details.open(item.app.id)}
                />
              ))}
              {data.stale.length === 0 && <Nothing>Nada parado por aqui.</Nothing>}
              {data.stale.length > LIMIT && <Nothing>E mais {data.stale.length - LIMIT}.</Nothing>}
            </ListSection>
          </div>
          {details.panel}
        </div>
      )}
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse justify-end gap-0.5 rounded-[10px] border border-sidebar-border bg-card px-3.5 py-2.5">
      <dt className="text-[12.5px] text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold tracking-tight">{value}</dd>
    </div>
  );
}

/** Barras de uma cor só, porque o tamanho já diz a quantidade. A cor da etapa fica no ponto ao lado do nome. */
function Stages({ stages }: { stages: { column: Column; count: number }[] }) {
  const max = Math.max(...stages.map((s) => s.count));
  return (
    <ListSection title="Candidaturas por etapa" action={<More to="/quadro">Ver quadro</More>}>
      {stages.map(({ column, count }) => (
        <li key={column.id} className="flex items-center gap-3 px-3 py-1.5 text-[13px] first:pt-3 last:pb-3">
          <span className="flex w-32 shrink-0 items-center gap-1.5">
            <span className="size-1.5 shrink-0 rounded-full" style={{ background: column.color }} />
            <span className="truncate" title={column.name}>
              {column.name}
            </span>
          </span>
          <span className="flex flex-1 items-center gap-2">
            {count > 0 && <span className="h-2.5 rounded-r-[4px] bg-primary" style={{ width: `${(count / max) * 92}%` }} />}
            <span className="text-muted-foreground tabular-nums">{count}</span>
          </span>
        </li>
      ))}
    </ListSection>
  );
}

function StaleRow({ item: { app, column, days }, selected, onOpen }: { item: StaleApplication; selected: boolean; onOpen: () => void }) {
  return (
    <li className={cn("border-sidebar-border not-first:border-t hover:bg-accent/50", selected && "bg-accent")}>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{app.role}</span>
          <span className="block truncate text-[12.5px] text-muted-foreground">{app.company}</span>
        </span>
        <span className="shrink-0 text-xs text-muted-foreground">Sem mudanças há {days} dias</span>
        <span className="inline-flex shrink-0 items-center gap-1.5 text-[12.5px] text-muted-foreground">
          <span className="size-1.5 rounded-full" style={{ background: column.color }} />
          {column.name}
        </span>
      </button>
    </li>
  );
}

function More({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link to={to} className="text-[12.5px] text-muted-foreground hover:text-foreground">
      {children}
    </Link>
  );
}

function Nothing({ children }: { children: React.ReactNode }) {
  return <li className="border-sidebar-border px-3 py-2.5 text-[13px] text-muted-foreground not-first:border-t">{children}</li>;
}
