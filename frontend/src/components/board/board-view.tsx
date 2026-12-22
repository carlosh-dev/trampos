"use client";

import { Columns3, List, Plus, Star } from "lucide-react";
import { useMemo, useState } from "react";

import { FormError } from "@/components/form/form-field";
import { matchesSearch, useSearch } from "@/components/layout/search";
import { Button } from "@/components/ui/button";
import { useBoard } from "@/lib/board";
import { isUpcoming, shortDate, shortWhen } from "@/lib/format";
import { WORK_MODELS, type Application, type Column } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { ApplicationDialog } from "./application-dialog";
import type { ColumnActions } from "./board-column";
import { ColumnDialog, DeleteColumnDialog } from "./column-dialog";
import { DetailPanel } from "./detail-panel";
import { KanbanBoard } from "./kanban-board";

type View = "quadro" | "lista";

export function BoardView({ initialView = "quadro" }: { initialView?: View }) {
  const { data: board, isPending, error, refetch } = useBoard();
  const { query, setQuery } = useSearch();
  const [view, setView] = useState<View>(initialView);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [appDialog, setAppDialog] = useState<{ open: boolean; editing: boolean; columnId?: string }>({ open: false, editing: false });
  const [columnDialog, setColumnDialog] = useState<{ open: boolean; column: Column | null }>({ open: false, column: null });
  const [deleting, setDeleting] = useState<Column | null>(null);

  const all = useMemo(() => board?.columns.flatMap((c) => c.applications) ?? [], [board]);
  const selected = all.find((a) => a.id === selectedId) ?? null;
  const nextInterview = useMemo(
    () =>
      all
        .filter((a) => isUpcoming(a.nextInterviewAt))
        .sort((a, b) => a.nextInterviewAt!.localeCompare(b.nextInterviewAt!))[0],
    [all],
  );

  // Com busca ativa, o quadro mostra só as candidaturas que batem.
  const filtered = useMemo(
    () =>
      board && query.trim()
        ? { ...board, columns: board.columns.map((c) => ({ ...c, applications: c.applications.filter((a) => matchesSearch(a, query)) })) }
        : board,
    [board, query],
  );
  const matches = filtered?.columns.reduce((n, c) => n + c.applications.length, 0) ?? 0;

  const actions: ColumnActions = {
    onAdd: (columnId) => setAppDialog({ open: true, editing: false, columnId }),
    onEdit: (column) => setColumnDialog({ open: true, column }),
    onDelete: (column) => setDeleting(column),
    onMove: () => {}, // KanbanBoard fornece a implementação
  };

  const addFirst = (
    <Button variant="outline" onClick={() => setAppDialog({ open: true, editing: false })}>
      <Plus /> Registrar a primeira
    </Button>
  );

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-4 px-5 pt-[18px] pb-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[280px] flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">{initialView === "lista" ? "Todas as candidaturas" : "Quadro de candidaturas"}</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            {!board
              ? "Carregando…"
              : query.trim()
                ? `${matches} de ${all.length} ${all.length === 1 ? "candidatura" : "candidaturas"} para “${query.trim()}”`
                : summary(all.length, board.columns.length, nextInterview)}
          </p>
        </div>
        <div role="group" aria-label="Visualização" className="flex h-9 rounded-md border border-border bg-card p-0.5">
          {(["quadro", "lista"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={cn(
                "flex cursor-pointer items-center gap-1.5 rounded-[5px] px-2.5 text-[13px] text-muted-foreground",
                view === v && "bg-accent text-foreground",
              )}
            >
              {v === "quadro" ? <Columns3 className="size-3.5" /> : <List className="size-3.5" />}
              {v === "quadro" ? "Quadro" : "Lista"}
            </button>
          ))}
        </div>
        <Button variant="outline" disabled={!board} onClick={() => setColumnDialog({ open: true, column: null })}>
          <Columns3 /> Nova coluna
        </Button>
        <Button disabled={!board?.columns.length} onClick={() => setAppDialog({ open: true, editing: false })}>
          <Plus strokeWidth={2.6} /> Nova candidatura
        </Button>
      </div>

      {error && (
        <div className="flex items-center gap-3">
          <FormError message={`Não foi possível carregar o quadro: ${error.message}`} />
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Tentar de novo
          </Button>
        </div>
      )}

      {isPending && <BoardSkeleton />}

      {/* No primeiro uso as colunas continuam visíveis, para mostrar como o quadro funciona. */}
      {board && board.columns.length > 0 && all.length === 0 && view === "quadro" && (
        <div className="flex flex-wrap items-center gap-3 rounded-[12px] border border-sidebar-border bg-card px-4 py-3">
          <div className="min-w-[240px] flex-1">
            <h2 className="text-sm font-medium">{firstApplication.title}</h2>
            <p className="mt-0.5 text-[13px] text-muted-foreground">{firstApplication.text}</p>
          </div>
          {addFirst}
        </div>
      )}

      {board && filtered && (
        <div className="flex min-h-0 flex-1 gap-3">
          {board.columns.length === 0 ? (
            <EmptyState title="Seu quadro está sem colunas" text="Cada coluna é uma etapa do processo seletivo, como Aplicado ou Entrevista.">
              <Button onClick={() => setColumnDialog({ open: true, column: null })}>
                <Columns3 /> Criar a primeira coluna
              </Button>
            </EmptyState>
          ) : all.length === 0 && view === "lista" ? (
            <EmptyState {...firstApplication}>{addFirst}</EmptyState>
          ) : query.trim() && matches === 0 ? (
            <EmptyState title="Nenhuma candidatura encontrada" text={`Nada bate com “${query.trim()}”. A busca olha empresa, cargo, requisitos, origem e observações.`}>
              <Button variant="outline" onClick={() => setQuery("")}>
                Limpar busca
              </Button>
            </EmptyState>
          ) : view === "quadro" ? (
            <KanbanBoard board={filtered} selectedId={selectedId} onOpen={setSelectedId} actions={actions} />
          ) : (
            <ListView columns={filtered.columns} selectedId={selectedId} onOpen={setSelectedId} />
          )}
          {selected && (
            <DetailPanel
              app={selected}
              column={board.columns.find((c) => c.id === selected.columnId)}
              onClose={() => setSelectedId(null)}
              onEdit={() => setAppDialog({ open: true, editing: true })}
            />
          )}
        </div>
      )}

      {board && (
        <>
          <ApplicationDialog
            open={appDialog.open}
            onOpenChange={(open) => setAppDialog((s) => ({ ...s, open }))}
            columns={board.columns}
            app={appDialog.editing ? selected : null}
            defaultColumnId={appDialog.columnId}
            onSaved={(app) => setSelectedId(app.id)}
          />
          <ColumnDialog
            open={columnDialog.open}
            onOpenChange={(open) => setColumnDialog((s) => ({ ...s, open }))}
            column={columnDialog.column}
          />
          <DeleteColumnDialog column={deleting} onOpenChange={(open) => !open && setDeleting(null)} />
        </>
      )}
    </main>
  );
}

const firstApplication = {
  title: "Registre sua primeira candidatura",
  text: "Só empresa e cargo são obrigatórios. Depois é só arrastar o card conforme o processo avança.",
};

function EmptyState({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1.5 py-16 text-center">
      <h2 className="text-base font-medium">{title}</h2>
      <p className="max-w-sm text-[13px] text-muted-foreground">{text}</p>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function summary(apps: number, columns: number, next?: Application) {
  const parts = [
    `${apps} ${apps === 1 ? "candidatura" : "candidaturas"} em ${columns} ${columns === 1 ? "etapa" : "etapas"}`,
  ];
  if (next) parts.push(`próxima entrevista: ${next.company}, ${shortWhen(next.nextInterviewAt!)}`);
  return parts.join(" · ");
}

function BoardSkeleton() {
  return (
    <div role="status" aria-label="Carregando o quadro" className="flex gap-2.5">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex w-[236px] flex-col gap-2">
          <div className="h-9 animate-pulse rounded-[9px] bg-card" />
          <div className="h-24 animate-pulse rounded-[10px] bg-card/60" />
          <div className="h-24 animate-pulse rounded-[10px] bg-card/40" />
        </div>
      ))}
    </div>
  );
}

function ListView({
  columns,
  selectedId,
  onOpen,
}: {
  columns: Column[];
  selectedId: string | null;
  onOpen: (id: string) => void;
}) {
  const rows = columns.flatMap((c) => c.applications.map((a) => ({ app: a, column: c })));
  return (
    <div className="min-w-0 flex-1 overflow-x-auto rounded-[12px] border border-sidebar-border">
      <table className="w-full text-left text-[13px]">
        <thead className="bg-sidebar text-[12px] text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-normal">Empresa</th>
            <th className="px-3 py-2 font-normal">Cargo</th>
            <th className="px-3 py-2 font-normal">Etapa</th>
            <th className="px-3 py-2 font-normal">Próxima entrevista</th>
            <th className="px-3 py-2 font-normal">Aplicado em</th>
            <th className="px-3 py-2 font-normal">Modelo</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ app, column }) => (
            <tr
              key={app.id}
              onClick={() => onOpen(app.id)}
              className={cn("cursor-pointer border-t border-sidebar-border hover:bg-accent/50", selectedId === app.id && "bg-accent")}
            >
              <td className="px-3 py-2 font-medium">
                <button type="button" className="flex cursor-pointer items-center gap-1.5 text-left" onClick={() => onOpen(app.id)}>
                  {app.company}
                  {app.favorite && <Star className="size-3 fill-primary text-primary" aria-label="Favorita" />}
                </button>
              </td>
              <td className="px-3 py-2">{app.role}</td>
              <td className="px-3 py-2">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-1.5 rounded-full" style={{ background: column.color }} />
                  {column.name}
                </span>
              </td>
              <td className={cn("px-3 py-2", isUpcoming(app.nextInterviewAt) ? "text-[#FBBF24]" : "text-muted-foreground")}>
                {app.nextInterviewAt ? shortWhen(app.nextInterviewAt) : "—"}
              </td>
              <td className="px-3 py-2 text-muted-foreground">{app.appliedAt ? shortDate(app.appliedAt) : "—"}</td>
              <td className="px-3 py-2 text-muted-foreground">{app.workModel ? WORK_MODELS[app.workModel] : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
