"use client";

import { CalendarClock, ExternalLink, Pencil, Star, Trash2, Video, X } from "lucide-react";
import { useState } from "react";

import { FormError } from "@/components/form/form-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ResumeField } from "@/components/resumes/resume-field";
import { useDeleteApplication, useUpdateApplication } from "@/lib/board";
import { fullWhen, hostname, isUpcoming, relativeDays, shortDate } from "@/lib/format";
import { WORK_MODELS, type Application, type Column } from "@/lib/schemas";
import { cn } from "@/lib/utils";

export function DetailPanel({
  app,
  column,
  onClose,
  onEdit,
}: {
  app: Application;
  column?: Column;
  onClose: () => void;
  onEdit: () => void;
}) {
  const update = useUpdateApplication();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const upcoming = isUpcoming(app.nextInterviewAt);

  return (
    <aside
      aria-label={`Detalhes: ${app.company}`}
      className="flex w-[320px] shrink-0 flex-col gap-3.5 overflow-y-auto rounded-[12px] border border-sidebar-border bg-sidebar p-4 max-lg:fixed max-lg:inset-y-3 max-lg:right-3 max-lg:z-40 max-lg:shadow-2xl"
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] text-muted-foreground">{app.company}</p>
          <h2 className="text-[17px] leading-snug font-semibold">{app.role}</h2>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label={app.favorite ? "Remover dos favoritos" : "Marcar como favorita"}
          aria-pressed={app.favorite}
          onClick={() => update.mutate({ id: app.id, favorite: !app.favorite })}
        >
          <Star className={cn("size-4", app.favorite && "fill-primary text-primary")} />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Fechar detalhes" onClick={onClose}>
          <X className="size-4" />
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {column && (
          <Badge>
            <span className="size-1.5 rounded-full" style={{ background: column.color }} />
            {column.name}
          </Badge>
        )}
        {app.workModel && <Badge>{WORK_MODELS[app.workModel]}</Badge>}
      </div>

      {app.nextInterviewAt && (
        <div className={cn("flex flex-col gap-2 rounded-[10px] border p-3", upcoming ? "border-primary/60 bg-primary/5" : "border-sidebar-border")}>
          <p className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
            <CalendarClock className="size-3.5" />
            {upcoming ? "Próxima entrevista" : "Última entrevista"}
          </p>
          <p className="text-[14px] font-medium">{fullWhen(app.nextInterviewAt)}</p>
          {app.interviewUrl && upcoming && (
            <Button asChild size="sm" className="mt-0.5">
              <a href={app.interviewUrl} target="_blank" rel="noreferrer">
                <Video /> Entrar na entrevista
              </a>
            </Button>
          )}
        </div>
      )}

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13px]">
        <dt className="text-muted-foreground">Aplicado em</dt>
        <dd>{app.appliedAt ? shortDate(app.appliedAt) : <span className="text-muted-foreground">{relativeDays(app.createdAt)}</span>}</dd>
        <dt className="text-muted-foreground">Origem</dt>
        <dd>{app.source || <span className="text-muted-foreground">Não informada</span>}</dd>
        <dt className="text-muted-foreground">Vaga</dt>
        <dd className="min-w-0">
          {app.jobUrl ? (
            <a href={app.jobUrl} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 text-primary hover:underline">
              <span className="truncate">{hostname(app.jobUrl)}</span>
              <ExternalLink className="size-3 shrink-0" />
            </a>
          ) : (
            <span className="text-muted-foreground">Sem link</span>
          )}
        </dd>
        {app.interviewUrl && !upcoming && (
          <>
            <dt className="text-muted-foreground">Entrevista</dt>
            <dd className="min-w-0">
              <a href={app.interviewUrl} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 text-primary hover:underline">
                <span className="truncate">{hostname(app.interviewUrl)}</span>
                <ExternalLink className="size-3 shrink-0" />
              </a>
            </dd>
          </>
        )}
      </dl>

      <ResumeField app={app} />

      {app.requirements.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <h3 className="text-[12px] text-muted-foreground">Requisitos</h3>
          <div className="flex flex-wrap gap-1">
            {app.requirements.map((r) => (
              <Badge key={r}>{r}</Badge>
            ))}
          </div>
        </section>
      )}

      {app.notes && (
        <section className="flex flex-col gap-1.5">
          <h3 className="text-[12px] text-muted-foreground">Observações</h3>
          <p className="rounded-[10px] border border-[#3a2f12] bg-[#1a160b] p-3 text-[13px] whitespace-pre-wrap text-[#f5e6b3]">{app.notes}</p>
        </section>
      )}

      <div className="mt-auto flex gap-2 pt-1">
        <Button variant="outline" className="flex-1" onClick={onEdit}>
          <Pencil /> Editar
        </Button>
        <Button variant="ghost" aria-label="Excluir candidatura" onClick={() => setConfirmDelete(true)}>
          <Trash2 />
        </Button>
      </div>

      <DeleteApplicationDialog app={confirmDelete ? app : null} onOpenChange={setConfirmDelete} onDeleted={onClose} />
    </aside>
  );
}

function DeleteApplicationDialog({
  app,
  onOpenChange,
  onDeleted,
}: {
  app: Application | null;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
}) {
  const del = useDeleteApplication();
  return (
    <Dialog open={!!app} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogTitle>Excluir esta candidatura?</DialogTitle>
        <DialogDescription>
          {app?.role} na {app?.company}. Essa ação não pode ser desfeita.
        </DialogDescription>
        <FormError message={del.error?.message} />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            variant="destructive"
            disabled={del.isPending}
            onClick={() =>
              app &&
              del.mutate(app.id, {
                onSuccess: () => {
                  onOpenChange(false);
                  onDeleted();
                },
              })
            }
          >
            {del.isPending ? "Excluindo…" : "Excluir"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
