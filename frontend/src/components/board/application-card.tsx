"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { TriangleAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { interviewAlert, isUpcoming, relativeDays, shortDate, shortWhen } from "@/lib/format";
import { WORK_MODELS, type Application } from "@/lib/schemas";
import { cn } from "@/lib/utils";

function when(app: Application): { text: string; hot: boolean } {
  if (isUpcoming(app.nextInterviewAt)) return { text: shortWhen(app.nextInterviewAt!), hot: true };
  if (app.appliedAt) return { text: shortDate(app.appliedAt), hot: false };
  return { text: relativeDays(app.createdAt), hot: false };
}

export function ApplicationCardView({
  app,
  selected,
  dragging,
  overlay,
}: {
  app: Application;
  selected?: boolean;
  dragging?: boolean;
  overlay?: boolean;
}) {
  const w = when(app);
  const alert = interviewAlert(app);
  return (
    <div
      className={cn(
        "flex w-full flex-col gap-1.5 rounded-[10px] border border-[#232327] bg-card px-3 py-2.5 text-left transition-colors hover:border-[#3a3a40]",
        selected && "border-primary ring-1 ring-primary hover:border-primary",
        dragging && "opacity-40",
        overlay && "rotate-2 shadow-xl shadow-black/50",
      )}
    >
      <div className="flex w-full items-center gap-1.5">
        <span className="min-w-0 truncate text-[13px] font-medium">{app.company}</span>
        {app.favorite && <Badge variant="warning">Favorita</Badge>}
        <span className={cn("ml-auto shrink-0 text-[11.5px]", w.hot ? "text-warning" : "text-muted-foreground")}>
          {w.text}
        </span>
      </div>
      <div className="text-sm leading-snug font-medium">{app.role}</div>
      {app.requirements.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {app.requirements.slice(0, 3).map((r) => (
            <Badge key={r}>{r}</Badge>
          ))}
          {app.requirements.length > 3 && <Badge>+{app.requirements.length - 3}</Badge>}
        </div>
      )}
      {alert && (
        <div className="flex items-center gap-1.5 text-xs text-warning">
          <TriangleAlert className="size-3.5" />
          {alert}
        </div>
      )}
      {(app.workModel || app.source) && (
        <div className="flex w-full items-center justify-between gap-2 border-t border-[#222226] pt-1.5 text-[11.5px] text-muted-foreground">
          <span>{app.workModel ? WORK_MODELS[app.workModel] : ""}</span>
          <span className="truncate">{app.source}</span>
        </div>
      )}
    </div>
  );
}

export function SortableApplicationCard({
  app,
  selected,
  onOpen,
}: {
  app: Application;
  selected: boolean;
  onOpen: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: app.id,
    data: { type: "application" },
  });
  return (
    <button
      ref={setNodeRef}
      type="button"
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className="w-full cursor-pointer touch-none rounded-[10px] text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onClick={() => onOpen(app.id)}
      aria-label={`${app.role} em ${app.company}`}
      {...attributes}
      {...listeners}
    >
      <ApplicationCardView app={app} selected={selected} dragging={isDragging} />
    </button>
  );
}
