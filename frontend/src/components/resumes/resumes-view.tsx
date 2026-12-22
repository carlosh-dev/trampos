"use client";

import { Download, FileText, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { FormError, FormField } from "@/components/form/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { fieldErrorsFrom } from "@/lib/api";
import { fileSize, shortWhen } from "@/lib/format";
import { useAddResume, useDeleteResume, useRenameResume, useResumeFile, useResumes } from "@/lib/resumes";
import { resumeFormSchema, type Resume } from "@/lib/schemas";

export function ResumesView() {
  const { data: resumes, isPending, error } = useResumes();
  const add = useAddResume();
  const file = useResumeFile();
  const [renaming, setRenaming] = useState<Resume | null>(null);
  const [deleting, setDeleting] = useState<Resume | null>(null);
  const failure = error ?? add.error ?? file.error;

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-4 px-5 pt-[18px] pb-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[280px] flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">Currículos</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Os arquivos ficam guardados no banco do app, neste computador. PDF, Word, ODT, RTF, TXT ou MD, até 20 MB.
          </p>
        </div>
        <Button disabled={add.isPending} onClick={() => add.mutate()}>
          <Plus strokeWidth={2.6} /> Adicionar currículo
        </Button>
      </div>

      <FormError message={failure?.message} />
      {isPending && <div className="h-24 animate-pulse rounded-[12px] bg-card/60" aria-hidden />}

      {resumes?.length === 0 && (
        <p className="py-10 text-center text-[13px] text-muted-foreground">
          Nenhum currículo ainda. Adicione uma versão e escolha qual foi enviada em cada candidatura.
        </p>
      )}

      {!!resumes?.length && (
        <ul className="divide-y divide-sidebar-border rounded-[12px] border border-sidebar-border">
          {resumes.map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-3 py-2.5">
              <button
                type="button"
                title={`Abrir ${r.fileName}`}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                onClick={() => file.mutate({ id: r.id, action: "open" })}
              >
                <FileText className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0">
                  <span className="block truncate text-[13.5px] font-medium">{r.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {r.fileName} · {fileSize(r.size)} · {shortWhen(r.createdAt)} · {usage(r.applications)}
                  </span>
                </span>
              </button>
              <Button variant="ghost" size="icon" aria-label={`Salvar uma cópia de ${r.name}`} title="Salvar uma cópia" onClick={() => file.mutate({ id: r.id, action: "save" })}>
                <Download className="size-4" />
              </Button>
              <Button variant="ghost" size="icon" aria-label={`Renomear ${r.name}`} title="Renomear" onClick={() => setRenaming(r)}>
                <Pencil className="size-4" />
              </Button>
              <Button variant="ghost" size="icon" aria-label={`Excluir ${r.name}`} title="Excluir" onClick={() => setDeleting(r)}>
                <Trash2 className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!renaming} onOpenChange={(open) => !open && setRenaming(null)}>
        <DialogContent className="max-w-sm">
          <DialogTitle>Renomear currículo</DialogTitle>
          <DialogDescription>O nome ajuda a diferenciar as versões. O arquivo não muda.</DialogDescription>
          {renaming && <RenameForm key={renaming.id} resume={renaming} onDone={() => setRenaming(null)} />}
        </DialogContent>
      </Dialog>
      <DeleteDialog resume={deleting} onClose={() => setDeleting(null)} />
    </main>
  );
}

function usage(n: number) {
  if (n === 0) return "sem candidaturas";
  return `${n} ${n === 1 ? "candidatura" : "candidaturas"}`;
}

function RenameForm({ resume, onDone }: { resume: Resume; onDone: () => void }) {
  const rename = useRenameResume();
  const [error, setError] = useState<string>();
  const serverErrors = fieldErrorsFrom(rename.error);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = resumeFormSchema.safeParse({ name: new FormData(e.currentTarget).get("name") });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setError(undefined);
    rename.mutate({ id: resume.id, name: parsed.data.name }, { onSuccess: onDone });
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-3">
      <FormError message={serverErrors.name ? undefined : rename.error?.message} />
      <FormField id="resume-name" name="name" label="Nome" defaultValue={resume.name} autoFocus error={error ?? serverErrors.name} />
      <div className="mt-1 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={rename.isPending}>
          Salvar
        </Button>
      </div>
    </form>
  );
}

function DeleteDialog({ resume, onClose }: { resume: Resume | null; onClose: () => void }) {
  const del = useDeleteResume();
  return (
    <Dialog
      open={!!resume}
      onOpenChange={(open) => {
        if (open) return;
        del.reset();
        onClose();
      }}
    >
      <DialogContent className="max-w-sm">
        <DialogTitle>Excluir “{resume?.name}”?</DialogTitle>
        <DialogDescription>
          {resume?.applications
            ? `Ele está em ${usage(resume.applications)}, que ${resume.applications === 1 ? "continua" : "continuam"} no quadro, sem currículo. `
            : ""}
          Essa ação não pode ser desfeita.
        </DialogDescription>
        <FormError message={del.error?.message} />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="destructive" disabled={del.isPending} onClick={() => resume && del.mutate(resume.id, { onSuccess: onClose })}>
            {del.isPending ? "Excluindo…" : "Excluir"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
