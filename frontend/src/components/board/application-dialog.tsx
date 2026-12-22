"use client";

import { useState } from "react";

import { FormError, FormField } from "@/components/form/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { fieldErrorsFrom } from "@/lib/api";
import { useCreateApplication, useUpdateApplication } from "@/lib/board";
import { useResumes } from "@/lib/resumes";
import { toLocalInput } from "@/lib/format";
import { applicationFormSchema, toApplicationPayload, WORK_MODELS, type Application, type Column } from "@/lib/schemas";

type Errors = Record<string, string | undefined>;

const selectClass =
  // appearance-none: sem isso o WebKit do Mac desenha o próprio botão cinza. A seta vem de .select-arrow.
  "select-arrow h-[38px] w-full appearance-none rounded-md border border-input bg-background pr-8 pl-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30";

/** Criar (sem `app`) ou editar uma candidatura. */
export function ApplicationDialog({
  open,
  onOpenChange,
  columns,
  app,
  defaultColumnId,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  columns: Column[];
  app?: Application | null;
  defaultColumnId?: string;
  onSaved?: (app: Application) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogTitle>{app ? "Editar candidatura" : "Nova candidatura"}</DialogTitle>
        <DialogDescription>Só empresa e cargo são obrigatórios. O resto você completa quando souber.</DialogDescription>
        {/* key: remonta o formulário a cada abertura, com os valores atuais */}
        {open && (
          <ApplicationForm
            key={app?.id ?? "new"}
            columns={columns}
            app={app}
            defaultColumnId={defaultColumnId}
            onDone={(saved) => {
              onSaved?.(saved);
              onOpenChange(false);
            }}
            onCancel={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ApplicationForm({
  columns,
  app,
  defaultColumnId,
  onDone,
  onCancel,
}: {
  columns: Column[];
  app?: Application | null;
  defaultColumnId?: string;
  onDone: (app: Application) => void;
  onCancel: () => void;
}) {
  const { data: resumes } = useResumes();
  const create = useCreateApplication();
  const update = useUpdateApplication();
  const mutation = app ? update : create;
  const [errors, setErrors] = useState<Errors>({});

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const raw = { ...Object.fromEntries(data), favorite: data.get("favorite") === "on" };
    const parsed = applicationFormSchema.safeParse(raw);
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({});
    const payload = toApplicationPayload(parsed.data);
    const handlers = {
      onSuccess: (res: { application: Application }) => onDone(res.application),
      onError: (err: unknown) => setErrors(fieldErrorsFrom(err)),
    };
    if (app) {
      // Mudou de coluna pelo formulário: vai para o fim da coluna nova.
      const moved = payload.columnId !== app.columnId;
      const { columnId, ...rest } = payload;
      update.mutate({ id: app.id, ...rest, ...(moved ? { columnId } : {}) }, handlers);
    } else {
      create.mutate(payload, handlers);
    }
  }

  const columnId = app?.columnId ?? defaultColumnId ?? columns[0]?.id;
  const serverError = mutation.error && Object.keys(fieldErrorsFrom(mutation.error)).length === 0 ? mutation.error.message : undefined;

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-3">
      <FormError message={serverError} />
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField name="company" label="Empresa" defaultValue={app?.company} placeholder="Ex.: Nubank" autoFocus error={errors.company} />
        <FormField name="role" label="Cargo" defaultValue={app?.role} placeholder="Ex.: Pessoa desenvolvedora sênior" error={errors.role} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="columnId">Etapa</Label>
          <select id="columnId" name="columnId" defaultValue={columnId} className={selectClass}>
            {columns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {errors.columnId && <p className="text-xs text-destructive">{errors.columnId}</p>}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="workModel">Modelo de trabalho</Label>
          <select id="workModel" name="workModel" defaultValue={app?.workModel ?? ""} className={selectClass}>
            {Object.entries(WORK_MODELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          name="nextInterviewAt"
          label="Próxima entrevista"
          type="datetime-local"
          defaultValue={toLocalInput(app?.nextInterviewAt ?? null)}
          error={errors.nextInterviewAt}
        />
        <FormField name="interviewUrl" label="Link da entrevista" type="url" defaultValue={app?.interviewUrl ?? ""} placeholder="https://meet.google.com/…" error={errors.interviewUrl} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField name="appliedAt" label="Aplicado em" type="date" defaultValue={app?.appliedAt ?? ""} error={errors.appliedAt} />
        <FormField name="source" label="Origem" defaultValue={app?.source} placeholder="LinkedIn, indicação…" error={errors.source} />
      </div>

      <FormField name="jobUrl" label="Link da vaga" type="url" defaultValue={app?.jobUrl ?? ""} placeholder="https://…" error={errors.jobUrl} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="resumeId">Currículo enviado</Label>
        {/* key: aplica o valor salvo quando a lista termina de carregar */}
        <select key={resumes ? "pronto" : "carregando"} id="resumeId" name="resumeId" defaultValue={app?.resumeId ?? ""} className={selectClass}>
          <option value="">Nenhum</option>
          {resumes?.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
          {!resumes && app?.resumeId && <option value={app.resumeId}>Carregando…</option>}
        </select>
        {errors.resumeId && <p className="text-xs text-destructive">{errors.resumeId}</p>}
      </div>
      <FormField
        name="requirements"
        label="Requisitos"
        defaultValue={app?.requirements.join(", ")}
        placeholder="Go, React, Postgres"
        hint={<span className="text-xs text-muted-foreground">Separe por vírgula</span>}
        error={errors.requirements}
      />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="notes">Observações</Label>
        <Textarea id="notes" name="notes" defaultValue={app?.notes} rows={3} placeholder="Contato do recrutador, pontos para estudar…" aria-invalid={errors.notes ? true : undefined} />
        {errors.notes && <p className="text-xs text-destructive">{errors.notes}</p>}
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-[13px]">
        <input type="checkbox" name="favorite" defaultChecked={app?.favorite} className="size-4 accent-primary" />
        Marcar como favorita
      </label>

      <div className="mt-1 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? "Salvando…" : app ? "Salvar" : "Criar candidatura"}
        </Button>
      </div>
    </form>
  );
}
