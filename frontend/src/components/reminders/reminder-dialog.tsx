import { useState } from "react";

import { FormError, FormField } from "@/components/form/form-field";
import { selectClass } from "@/components/form/select-class";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { fieldErrorsFrom } from "@/lib/api";
import { useBoard } from "@/lib/board";
import { toLocalInput } from "@/lib/format";
import { useCreateReminder, useDeleteReminder, useUpdateReminder } from "@/lib/reminders";
import { reminderFormSchema, type Reminder } from "@/lib/schemas";

/** `reminder: null` cria um novo. */
export type ReminderTarget = { reminder: Reminder | null };

export function ReminderDialog({ target, onClose }: { target: ReminderTarget | null; onClose: () => void }) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle>{target?.reminder ? "Editar lembrete" : "Novo lembrete"}</DialogTitle>
        <DialogDescription>O sistema avisa na hora marcada.</DialogDescription>
        {target && <ReminderForm key={target.reminder?.id ?? "new"} reminder={target.reminder} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function ReminderForm({ reminder, onDone }: ReminderTarget & { onDone: () => void }) {
  const { data: board } = useBoard();
  const create = useCreateReminder();
  const update = useUpdateReminder();
  const del = useDeleteReminder();
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = reminderFormSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({});
    const handlers = { onSuccess: onDone, onError: (err: unknown) => setErrors(fieldErrorsFrom(err)) };
    if (reminder) update.mutate({ id: reminder.id, ...parsed.data }, handlers);
    else create.mutate(parsed.data, handlers);
  }

  const failed = [create.error, update.error, del.error].find((e) => e && Object.keys(fieldErrorsFrom(e)).length === 0);
  const pending = create.isPending || update.isPending || del.isPending;
  const applications = board?.columns.flatMap((c) => c.applications).sort((a, b) => a.company.localeCompare(b.company));

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-3">
      <FormError message={failed?.message} />
      <FormField name="text" label="Lembrar de" defaultValue={reminder?.text} placeholder="Ex.: Responder o e-mail do RH" autoFocus error={errors.text} />
      <FormField name="at" label="Data e hora" type="datetime-local" defaultValue={toLocalInput(reminder?.at ?? null)} error={errors.at} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="applicationId">Candidatura (opcional)</Label>
        {/* key: aplica o valor salvo quando a lista termina de carregar */}
        <select
          key={applications ? "pronto" : "carregando"}
          id="applicationId"
          name="applicationId"
          defaultValue={reminder?.applicationId ?? ""}
          className={selectClass}
        >
          <option value="">Nenhuma</option>
          {applications?.map((a) => (
            <option key={a.id} value={a.id}>
              {a.company}: {a.role}
            </option>
          ))}
          {!applications && reminder?.applicationId && <option value={reminder.applicationId}>Carregando…</option>}
        </select>
        {errors.applicationId && <p className="text-xs text-destructive">{errors.applicationId}</p>}
      </div>
      <div className="mt-1 flex gap-2">
        {reminder && (
          <Button type="button" variant="ghost" disabled={pending} onClick={() => del.mutate(reminder.id, { onSuccess: onDone })}>
            Excluir
          </Button>
        )}
        <Button type="button" variant="ghost" className="ml-auto" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pending}>
          {create.isPending || update.isPending ? "Salvando…" : reminder ? "Salvar" : "Criar lembrete"}
        </Button>
      </div>
    </form>
  );
}
