import { BellOff, Plus } from "lucide-react";
import { useMemo, useState } from "react";

import { useDetails } from "@/components/board/use-details";
import { FormError } from "@/components/form/form-field";
import { EmptyState } from "@/components/layout/empty-state";
import { ListSection } from "@/components/layout/list-section";
import { Button } from "@/components/ui/button";
import { useNow } from "@/lib/agenda";
import { useBoard } from "@/lib/board";
import { fullWhen } from "@/lib/format";
import { groupReminders, isOverdue, useReminders, useUpdateReminder } from "@/lib/reminders";
import type { Reminder } from "@/lib/schemas";
import { leadOptions, useSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { ReminderDialog, type ReminderTarget } from "./reminder-dialog";

const DONE_LIMIT = 10;
const isWindows = /Windows/.test(navigator.userAgent);

export function RemindersView() {
  const { data, isPending, error, refetch } = useReminders();
  const { data: board } = useBoard();
  const update = useUpdateReminder();
  const { data: settings } = useSettings();
  const lead = leadOptions.find((o) => o.minutes > 0 && o.minutes === (settings?.interviewLead ?? 60));
  const now = useNow();
  const details = useDetails(board);
  const [target, setTarget] = useState<ReminderTarget | null>(null);
  const groups = useMemo(() => data && groupReminders(data.reminders, now), [data, now]);
  const companies = useMemo(
    () => new Map(board?.columns.flatMap((c) => c.applications.map((a) => [a.id, a.company] as const))),
    [board],
  );

  const add = (
    <Button onClick={() => setTarget({ reminder: null })}>
      <Plus strokeWidth={2.6} /> Novo lembrete
    </Button>
  );
  const section = (title: string, list: Reminder[]) =>
    list.length > 0 && (
      <ListSection title={title}>
        {list.map((r) => (
          <ReminderRow
            key={r.id}
            reminder={r}
            overdue={isOverdue(r, now)}
            company={r.applicationId ? companies.get(r.applicationId) : undefined}
            onToggle={() => update.mutate({ id: r.id, done: !r.doneAt })}
            onEdit={() => setTarget({ reminder: r })}
            onOpenApplication={() => details.open(r.applicationId)}
          />
        ))}
      </ListSection>
    );

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-4 px-5 pt-[18px] pb-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[280px] flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">Lembretes</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            {lead ? `O Trampos também avisa ${lead.label.toLowerCase()} de cada entrevista.` : "O aviso de entrevistas está desligado nas Configurações."}
            {isWindows && " No Windows, ele precisa estar aberto para avisar."}
          </p>
        </div>
        {add}
      </div>

      {data?.alertsBlocked && (
        <p className="flex items-center gap-2 rounded-md border border-[#4a3912] bg-[#2e2410] px-3 py-2 text-[13px] text-warning">
          <BellOff className="size-4 shrink-0" />
          O sistema não está deixando o Trampos avisar. Libere nas configurações de notificações do computador e abra o app de novo.
        </p>
      )}
      {(error ?? update.error) && (
        <div className="flex items-center gap-3">
          <FormError
            message={error ? `Não foi possível carregar os lembretes: ${error.message}` : `Não foi possível salvar: ${update.error?.message}`}
          />
          {error && (
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Tentar de novo
            </Button>
          )}
        </div>
      )}
      {isPending && (
        <div role="status" aria-label="Carregando os lembretes" className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-[10px] bg-card" />
          ))}
        </div>
      )}

      {groups && (
        <div className="flex min-h-0 flex-1 gap-3">
          {data?.reminders.length === 0 ? (
            <EmptyState title="Nenhum lembrete" text="Anote o que não pode esquecer, como responder um recrutador ou entregar um teste.">
              {null}
            </EmptyState>
          ) : (
            <div className="flex min-w-0 flex-1 flex-col gap-4">
              {section("Atrasados", groups.overdue)}
              {section("Hoje", groups.today)}
              {section("Próximos", groups.later)}
              {section("Concluídos", groups.done.slice(0, DONE_LIMIT))}
            </div>
          )}
          {details.panel}
        </div>
      )}
      <ReminderDialog target={target} onClose={() => setTarget(null)} />
    </main>
  );
}

function ReminderRow({
  reminder,
  overdue,
  company,
  onToggle,
  onEdit,
  onOpenApplication,
}: {
  reminder: Reminder;
  overdue: boolean;
  company?: string;
  onToggle: () => void;
  onEdit: () => void;
  onOpenApplication: () => void;
}) {
  const done = !!reminder.doneAt;
  return (
    <li className="flex items-center gap-3 border-sidebar-border px-3 not-first:border-t hover:bg-accent/50">
      <input
        type="checkbox"
        checked={done}
        onChange={onToggle}
        aria-label={`Concluir: ${reminder.text}`}
        className="size-4 shrink-0 cursor-pointer accent-primary"
      />
      <button
        type="button"
        onClick={onEdit}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-[10px] py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className={cn("min-w-0 flex-1 truncate text-sm", done && "text-muted-foreground line-through")}>{reminder.text}</span>
        <span className={cn("shrink-0 text-[12.5px]", overdue ? "text-warning" : "text-muted-foreground")}>{fullWhen(reminder.at)}</span>
      </button>
      {company && (
        <button type="button" onClick={onOpenApplication} className="max-w-40 shrink-0 cursor-pointer truncate text-[12.5px] text-muted-foreground hover:underline">
          {company}
        </button>
      )}
    </li>
  );
}
