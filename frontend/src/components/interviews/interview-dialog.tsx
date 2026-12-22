import { useState } from "react";

import { FormError, FormField } from "@/components/form/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { fieldErrorsFrom } from "@/lib/api";
import { useCreateInterview, useDeleteInterview, useUpdateInterview } from "@/lib/board";
import { toLocalInput } from "@/lib/format";
import { interviewFormSchema, type Application, type Interview } from "@/lib/schemas";

/** `interview: null` cria uma nova. */
export type InterviewTarget = { app: Application; interview: Interview | null };

export function InterviewDialog({ target, onClose }: { target: InterviewTarget | null; onClose: () => void }) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle>{target?.interview ? "Editar entrevista" : "Nova entrevista"}</DialogTitle>
        <DialogDescription>
          {target?.app.role} em {target?.app.company}
        </DialogDescription>
        {target && <InterviewForm key={target.interview?.id ?? "new"} {...target} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function InterviewForm({ app, interview, onDone }: InterviewTarget & { onDone: () => void }) {
  const create = useCreateInterview();
  const update = useUpdateInterview();
  const del = useDeleteInterview();
  const [confirming, setConfirming] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = interviewFormSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({});
    const handlers = { onSuccess: onDone, onError: (err: unknown) => setErrors(fieldErrorsFrom(err)) };
    if (interview) update.mutate({ id: interview.id, ...parsed.data }, handlers);
    else create.mutate({ applicationId: app.id, ...parsed.data }, handlers);
  }

  const failed = [create.error, update.error, del.error].find((e) => e && Object.keys(fieldErrorsFrom(e)).length === 0);
  const pending = create.isPending || update.isPending || del.isPending;

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-3">
      <FormError message={failed?.message} />
      <FormField name="title" label="Etapa ou tipo" defaultValue={interview?.title} placeholder="Ex.: Conversa com RH" autoFocus error={errors.title} />
      <FormField name="at" label="Data e hora" type="datetime-local" defaultValue={toLocalInput(interview?.at ?? null)} error={errors.at} />
      <FormField name="url" label="Link" type="url" defaultValue={interview?.url ?? ""} placeholder="https://meet.google.com/…" error={errors.url} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="interview-notes">Anotações</Label>
        <Textarea
          id="interview-notes"
          name="notes"
          defaultValue={interview?.notes}
          rows={5}
          placeholder="Com quem foi, o que perguntaram, próximos passos…"
          aria-invalid={errors.notes ? true : undefined}
        />
        {errors.notes && <p className="text-xs text-destructive">{errors.notes}</p>}
      </div>
      <div className="mt-1 flex gap-2">
        {interview && (
          <Button
            type="button"
            variant={confirming ? "destructive" : "ghost"}
            disabled={pending}
            onClick={() => (confirming ? del.mutate(interview.id, { onSuccess: onDone }) : setConfirming(true))}
          >
            {confirming ? "Confirmar exclusão" : "Excluir"}
          </Button>
        )}
        <Button type="button" variant="ghost" className="ml-auto" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pending}>
          {create.isPending || update.isPending ? "Salvando…" : interview ? "Salvar" : "Adicionar"}
        </Button>
      </div>
    </form>
  );
}
