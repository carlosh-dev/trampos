"use client";

import { FileText, Paperclip } from "lucide-react";

import { FormError } from "@/components/form/form-field";
import { Button } from "@/components/ui/button";
import { useUpdateApplication } from "@/lib/board";
import { useAddResume, useResumeFile, useResumes } from "@/lib/resumes";
import type { Application } from "@/lib/schemas";

/** Currículo enviado na candidatura: abre o arquivo ou anexa um novo. */
export function ResumeField({ app }: { app: Application }) {
  const { data: resumes } = useResumes();
  const add = useAddResume();
  const file = useResumeFile();
  const update = useUpdateApplication();
  const resume = resumes?.find((r) => r.id === app.resumeId);
  const error = add.error ?? file.error ?? update.error;

  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="text-[12px] text-muted-foreground">Currículo enviado</h3>
      {resume ? (
        <Button
          variant="outline"
          className="justify-start"
          title={`Abrir ${resume.fileName}`}
          disabled={file.isPending}
          onClick={() => file.mutate({ id: resume.id, action: "open" })}
        >
          <FileText />
          <span className="truncate">{resume.name}</span>
        </Button>
      ) : (
        <Button
          variant="outline"
          className="justify-start text-muted-foreground"
          disabled={add.isPending || (!!app.resumeId && !resumes)}
          onClick={() =>
            add.mutate(undefined, {
              onSuccess: (created) => created && update.mutate({ id: app.id, resumeId: created.id }),
            })
          }
        >
          <Paperclip /> Anexar currículo
        </Button>
      )}
      <FormError message={error?.message} />
    </section>
  );
}
