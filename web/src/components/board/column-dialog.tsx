"use client";

import { Check } from "lucide-react";
import { useState } from "react";

import { FormError, FormField } from "@/components/auth/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { fieldErrorsFrom } from "@/lib/auth";
import { useCreateColumn, useDeleteColumn, useUpdateColumn } from "@/lib/board";
import { columnFormSchema, type Column } from "@/lib/schemas";
import { cn } from "@/lib/utils";

export const COLUMN_COLORS = ["#8B8B93", "#60A5FA", "#A78BFA", "#F472B6", "#FBBF24", "#FDE047", "#4ADE80", "#2DD4BF", "#F87171", "#55555C"];

/** Criar (sem `column`) ou renomear/recolorir uma coluna. */
export function ColumnDialog({
  open,
  onOpenChange,
  column,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  column?: Column | null;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogTitle>{column ? "Editar coluna" : "Nova coluna"}</DialogTitle>
        <DialogDescription>Cada coluna é uma etapa do seu processo seletivo.</DialogDescription>
        {open && <ColumnForm key={column?.id ?? "new"} column={column} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function ColumnForm({ column, onDone }: { column?: Column | null; onDone: () => void }) {
  const create = useCreateColumn();
  const update = useUpdateColumn();
  const mutation = column ? update : create;
  const [color, setColor] = useState(column?.color.toUpperCase() ?? COLUMN_COLORS[1]);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = columnFormSchema.safeParse({ name: new FormData(e.currentTarget).get("name"), color });
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({});
    const handlers = { onSuccess: onDone, onError: (err: unknown) => setErrors(fieldErrorsFrom(err)) };
    if (column) update.mutate({ id: column.id, ...parsed.data }, handlers);
    else create.mutate(parsed.data, handlers);
  }

  const serverError = mutation.error && Object.keys(fieldErrorsFrom(mutation.error)).length === 0 ? mutation.error.message : undefined;

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-3">
      <FormError message={serverError} />
      <FormField id="column-name" name="name" label="Nome" defaultValue={column?.name} placeholder="Ex.: Teste técnico" autoFocus error={errors.name} />
      <fieldset className="flex flex-col gap-1.5">
        <Label asChild>
          <legend>Cor</legend>
        </Label>
        <div className="flex flex-wrap gap-1.5">
          {COLUMN_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Cor ${c}`}
              aria-pressed={color === c}
              onClick={() => setColor(c)}
              className={cn(
                "flex size-7 cursor-pointer items-center justify-center rounded-full border-2 border-transparent",
                color === c && "border-foreground",
              )}
            >
              <span className="flex size-5 items-center justify-center rounded-full" style={{ background: c }}>
                {color === c && <Check className="size-3 text-black" strokeWidth={3} />}
              </span>
            </button>
          ))}
        </div>
        {errors.color && <p className="text-xs text-destructive">{errors.color}</p>}
      </fieldset>
      <div className="mt-1 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? "Salvando…" : column ? "Salvar" : "Criar coluna"}
        </Button>
      </div>
    </form>
  );
}

/** Confirmação para excluir coluna. A API recusa (409) se ainda houver candidaturas nela. */
export function DeleteColumnDialog({ column, onOpenChange }: { column: Column | null; onOpenChange: (open: boolean) => void }) {
  const del = useDeleteColumn();
  const count = column?.applications.length ?? 0;
  return (
    <Dialog
      open={!!column}
      onOpenChange={(o) => {
        if (!o) del.reset();
        onOpenChange(o);
      }}
    >
      <DialogContent className="max-w-sm">
        <DialogTitle>Excluir a coluna “{column?.name}”?</DialogTitle>
        <DialogDescription>
          {count > 0
            ? `Ela ainda tem ${count} ${count === 1 ? "candidatura" : "candidaturas"}. Mova para outra coluna antes de excluir.`
            : "A coluna está vazia. Essa ação não pode ser desfeita."}
        </DialogDescription>
        <FormError message={del.error?.message} />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            variant="destructive"
            disabled={count > 0 || del.isPending}
            onClick={() => column && del.mutate(column.id, { onSuccess: () => onOpenChange(false) })}
          >
            {del.isPending ? "Excluindo…" : "Excluir"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
