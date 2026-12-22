import { useMemo } from "react";
import { Link } from "react-router";

import { FormError } from "@/components/form/form-field";
import { EmptyState } from "@/components/layout/empty-state";
import { Stat } from "@/components/layout/stat";
import { Button } from "@/components/ui/button";
import { useNow } from "@/lib/agenda";
import { useBoard } from "@/lib/board";
import { buildMetrics, percent, WEEKS, type Rate } from "@/lib/metrics";
import { useResumes } from "@/lib/resumes";

const dayMonth = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit" });

export function MetricsView() {
  const { data: board, isPending, error, refetch } = useBoard();
  const { data: resumes } = useResumes();
  const now = useNow();
  const data = useMemo(() => board && buildMetrics(board, resumes ?? [], now), [board, resumes, now]);

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-4 px-5 pt-[18px] pb-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Métricas</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">O que está funcionando na sua busca.</p>
      </div>

      {error && (
        <div className="flex items-center gap-3">
          <FormError message={`Não foi possível carregar as métricas: ${error.message}`} />
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Tentar de novo
          </Button>
        </div>
      )}
      {isPending && <div role="status" aria-label="Carregando as métricas" className="h-40 animate-pulse rounded-[10px] bg-card" />}

      {data?.total === 0 && (
        <EmptyState title="Ainda não há o que medir" text="As métricas aparecem quando você registrar as primeiras candidaturas.">
          <Button asChild variant="outline">
            <Link to="/quadro">Ir para o quadro</Link>
          </Button>
        </EmptyState>
      )}

      {data && data.total > 0 && (
        <>
          <dl className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
            <Stat label="Candidaturas" value={data.total} />
            <Stat label="Chegaram a uma entrevista" value={data.interviewed} />
            <Stat label="Taxa de entrevistas" value={percent(data.interviewed, data.total)} />
            <Stat
              label="Média até a 1ª entrevista"
              value={data.averageWait === null ? "—" : `${data.averageWait} ${data.averageWait === 1 ? "dia" : "dias"}`}
            />
          </dl>
          <Weeks weeks={data.weeks} />
          <div className="grid items-start gap-4 xl:grid-cols-2">
            <RateTable title="Por origem" column="Origem" rates={data.bySource} />
            <RateTable title="Por currículo enviado" column="Currículo" rates={data.byResume} />
          </div>
          <p className="text-[12.5px] text-muted-foreground">
            Candidaturas sem “Aplicado em” contam pela data em que foram registradas e ficam fora da média até a 1ª entrevista.
          </p>
        </>
      )}
    </main>
  );
}

function Weeks({ weeks }: { weeks: { start: Date; count: number }[] }) {
  const max = Math.max(1, ...weeks.map((w) => w.count));
  return (
    <section aria-label="Candidaturas por semana" className="flex flex-col gap-1.5">
      <h2 className="text-[12.5px] text-muted-foreground">Candidaturas por semana, últimas {WEEKS} semanas</h2>
      <ol className="flex gap-1 rounded-[10px] border border-sidebar-border bg-card px-3 pt-3 pb-2">
        {weeks.map(({ start, count }) => (
          <li
            key={start.getTime()}
            aria-label={`Semana de ${dayMonth.format(start)}: ${count}`}
            className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-[11.5px] text-muted-foreground tabular-nums"
          >
            <span className="flex h-28 w-full flex-col items-center justify-end gap-1 border-b border-border">
              {count > 0 && (
                <>
                  <span className="text-foreground">{count}</span>
                  <span className="w-6 max-w-full rounded-t-[4px] bg-primary" style={{ height: `${(count / max) * 80}%` }} />
                </>
              )}
            </span>
            {dayMonth.format(start)}
          </li>
        ))}
      </ol>
    </section>
  );
}

function RateTable({ title, column, rates }: { title: string; column: string; rates: Rate[] }) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-1.5">
      <h2 className="text-[12.5px] text-muted-foreground">{title}</h2>
      <div className="overflow-hidden rounded-[10px] border border-sidebar-border bg-card">
        <table className="w-full table-fixed text-left text-[13px]">
          <thead className="text-[12px] text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-normal">{column}</th>
              <th className="w-28 px-3 py-2 text-right font-normal">Candidaturas</th>
              <th className="w-28 px-3 py-2 text-right font-normal">Com entrevista</th>
              <th className="w-16 px-3 py-2 text-right font-normal">Taxa</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {rates.map((r) => (
              <tr key={r.label} className="border-t border-sidebar-border">
                <td className="truncate px-3 py-2" title={r.label}>
                  {r.label}
                </td>
                <td className="px-3 py-2 text-right">{r.total}</td>
                <td className="px-3 py-2 text-right">{r.interviewed}</td>
                <td className="px-3 py-2 text-right font-medium">{percent(r.interviewed, r.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
