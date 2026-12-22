import { Video } from "lucide-react";

import { Button } from "@/components/ui/button";
import { fullWhen, nextInterview } from "@/lib/format";
import type { Application, Interview } from "@/lib/schemas";
import { cn } from "@/lib/utils";

/** Entrevistas de uma candidatura em ordem de data, com a próxima em destaque. Clicar abre a edição. */
export function InterviewList({ app, now, onEdit }: { app: Application; now?: number; onEdit: (interview: Interview) => void }) {
  const next = nextInterview(app, now);
  return (
    <ol className="flex flex-col gap-1.5">
      {app.interviews.map((i) => (
        <li key={i.id} className={cn("flex items-center rounded-[10px] border", i === next ? "border-primary/60 bg-primary/5" : "border-sidebar-border")}>
          <button
            type="button"
            onClick={() => onEdit(i)}
            className="flex min-w-0 flex-1 cursor-pointer flex-col gap-0.5 rounded-[10px] px-3 py-2 text-left outline-none hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring"
          >
            {i === next && <span className="text-[12px] text-muted-foreground">Próxima entrevista</span>}
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-[13.5px] font-medium">{i.title || "Entrevista"}</span>
              <span className="text-[12.5px] text-muted-foreground">{fullWhen(i.at)}</span>
            </span>
            {i.notes && <span className="mt-1 line-clamp-3 text-[13px] whitespace-pre-wrap">{i.notes}</span>}
          </button>
          {i === next && i.url && (
            <Button asChild size="sm" className="mr-3">
              <a href={i.url} target="_blank" rel="noreferrer" aria-label={`Entrar na entrevista: ${app.company}`}>
                <Video /> Entrar
              </a>
            </Button>
          )}
        </li>
      ))}
    </ol>
  );
}
