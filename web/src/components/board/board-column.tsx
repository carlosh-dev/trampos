"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowLeft, ArrowRight, Ellipsis, Palette, Pencil, Plus, Trash2 } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Application, Column } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { SortableApplicationCard } from "./application-card";

export type ColumnActions = {
  onAdd: (columnId: string) => void;
  onEdit: (column: Column) => void;
  onDelete: (column: Column) => void;
  onMove: (column: Column, dir: -1 | 1) => void;
};

export function BoardColumn({
  column,
  apps,
  selectedId,
  onOpen,
  actions,
  isFirst,
  isLast,
}: {
  column: Column;
  apps: Application[];
  selectedId: string | null;
  onOpen: (id: string) => void;
  actions: ColumnActions;
  isFirst: boolean;
  isLast: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `col:${column.id}`,
    data: { type: "column" },
  });
  const { setNodeRef: setDropRef, isOver } = useDroppable({ id: `drop:${column.id}`, data: { type: "column-body", columnId: column.id } });

  return (
    <section
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition: transition }}
      aria-label={column.name}
      className={cn("flex max-w-[300px] min-w-[236px] flex-[1_0_236px] flex-col gap-2", isDragging && "opacity-50")}
    >
      <div
        className="flex h-9 cursor-grab touch-none items-center gap-2 rounded-[9px] border border-sidebar-border bg-card pr-1.5 pl-2.5 active:cursor-grabbing"
        {...attributes}
        {...listeners}
        aria-label={`Coluna ${column.name}. Arraste para reordenar.`}
      >
        <span className="size-2 shrink-0 rounded-full" style={{ background: column.color }} />
        <h2 className="truncate text-[13.5px] font-medium">{column.name}</h2>
        <span className="text-xs text-muted-foreground">{apps.length}</span>
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={`Opções da coluna ${column.name}`}
            className="ml-auto flex size-[26px] cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-accent"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <Ellipsis className="size-3.5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => actions.onAdd(column.id)}>
              <Plus /> Nova candidatura aqui
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => actions.onEdit(column)}>
              <Pencil /> Renomear
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => actions.onEdit(column)}>
              <Palette /> Mudar cor
            </DropdownMenuItem>
            <DropdownMenuItem disabled={isFirst} onSelect={() => actions.onMove(column, -1)}>
              <ArrowLeft /> Mover para a esquerda
            </DropdownMenuItem>
            <DropdownMenuItem disabled={isLast} onSelect={() => actions.onMove(column, 1)}>
              <ArrowRight /> Mover para a direita
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => actions.onDelete(column)}>
              <Trash2 /> Excluir coluna
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div ref={setDropRef} className="flex min-h-16 flex-col gap-2 rounded-[10px]">
        <SortableContext items={apps.map((a) => a.id)} strategy={verticalListSortingStrategy}>
          {apps.map((app) => (
            <SortableApplicationCard key={app.id} app={app} selected={app.id === selectedId} onOpen={onOpen} />
          ))}
        </SortableContext>
        {apps.length === 0 && (
          <div
            className={cn(
              "rounded-[10px] border border-dashed border-[#2a2a2f] px-2 py-3.5 text-center text-xs text-muted-foreground",
              isOver && "border-primary/60 text-foreground",
            )}
          >
            Arraste uma candidatura para cá
          </div>
        )}
      </div>
    </section>
  );
}
