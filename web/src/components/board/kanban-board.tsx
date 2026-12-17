"use client";

import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { arrayMove, horizontalListSortingStrategy, SortableContext, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { boardKey, positionBetween, useUpdateApplication, useUpdateColumn } from "@/lib/board";
import type { Application, Board, Column } from "@/lib/schemas";
import { ApplicationCardView } from "./application-card";
import { BoardColumn, type ColumnActions } from "./board-column";

type Items = Record<string, string[]>; // id da coluna -> ids dos cards, em ordem

const toItems = (board: Board): Items =>
  Object.fromEntries(board.columns.map((c) => [c.id, c.applications.map((a) => a.id)]));

/** Aplica no cache a nova coluna/posição do card, sem esperar a rede (evita o card "voltar" por um instante). */
function moveInCache(board: Board, id: string, columnId: string, position: number): Board {
  const app = board.columns.flatMap((c) => c.applications).find((a) => a.id === id);
  if (!app) return board;
  const moved = { ...app, columnId, position };
  return {
    ...board,
    columns: board.columns.map((c) => {
      const apps = c.applications.filter((a) => a.id !== id);
      if (c.id === columnId) apps.push(moved);
      return { ...c, applications: apps.sort((a, b) => a.position - b.position) };
    }),
  };
}

export function KanbanBoard({
  board,
  selectedId,
  onOpen,
  actions,
}: {
  board: Board;
  selectedId: string | null;
  onOpen: (id: string) => void;
  actions: ColumnActions;
}) {
  const qc = useQueryClient();
  const updateApp = useUpdateApplication();
  const updateColumn = useUpdateColumn();

  const [items, setItems] = useState<Items | null>(null); // só existe durante o arraste de um card
  const [activeId, setActiveId] = useState<string | null>(null);

  const apps = useMemo(() => {
    const map = new Map<string, Application>();
    board.columns.forEach((c) => c.applications.forEach((a) => map.set(a.id, a)));
    return map;
  }, [board]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), // clique simples abre o card
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const current = items ?? toItems(board);

  function containerOf(id: string, from: Items = current): string | undefined {
    if (id.startsWith("drop:")) return id.slice(5);
    if (id.startsWith("col:")) return id.slice(4);
    return Object.keys(from).find((col) => from[col].includes(id));
  }

  function onDragStart({ active }: DragStartEvent) {
    setActiveId(String(active.id));
    if (active.data.current?.type === "application") setItems(toItems(board));
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!items || !over || active.data.current?.type !== "application") return;
    const id = String(active.id);
    const from = containerOf(id, items);
    const to = containerOf(String(over.id), items);
    if (!from || !to || from === to) return;

    setItems((prev) => {
      if (!prev) return prev;
      const target = prev[to];
      const overIndex = target.indexOf(String(over.id));
      const index = overIndex >= 0 ? overIndex : target.length;
      return {
        ...prev,
        [from]: prev[from].filter((x) => x !== id),
        [to]: [...target.slice(0, index), id, ...target.slice(index)],
      };
    });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const id = String(active.id);
    setActiveId(null);

    if (active.data.current?.type === "column") {
      if (over && over.id !== active.id) reorderColumn(id.slice(4), String(over.id));
      return;
    }

    const finalItems = items;
    setItems(null);
    if (!finalItems || !over) return;

    const columnId = containerOf(id, finalItems);
    if (!columnId) return;
    let order = finalItems[columnId];
    const overIndex = order.indexOf(String(over.id));
    const activeIndex = order.indexOf(id);
    if (overIndex >= 0 && overIndex !== activeIndex) order = arrayMove(order, activeIndex, overIndex);

    const index = order.indexOf(id);
    const before = order[index - 1] ? apps.get(order[index - 1])?.position : undefined;
    const after = order[index + 1] ? apps.get(order[index + 1])?.position : undefined;
    const app = apps.get(id)!;
    const position = positionBetween(before, after);
    const sameSpot = app.columnId === columnId && ((before ?? -Infinity) < app.position && app.position < (after ?? Infinity));
    if (sameSpot) return;

    qc.setQueryData<Board>(boardKey, (b) => (b ? moveInCache(b, id, columnId, position) : b));
    updateApp.mutate({ id, columnId, position });
  }

  function reorderColumn(columnId: string, overId: string) {
    const ids = board.columns.map((c) => c.id);
    const from = ids.indexOf(columnId);
    const to = ids.indexOf(overId.startsWith("col:") ? overId.slice(4) : (containerOf(overId) ?? ""));
    if (from < 0 || to < 0 || from === to) return;
    const order = arrayMove(board.columns, from, to);
    const position = positionBetween(order[to - 1]?.position, order[to + 1]?.position);
    updateColumn.mutate({ id: columnId, position });
  }

  const moveColumn: ColumnActions["onMove"] = (column: Column, dir) => {
    const ids = board.columns.map((c) => c.id);
    const target = board.columns[ids.indexOf(column.id) + dir];
    if (target) reorderColumn(column.id, `col:${target.id}`);
  };

  const active = activeId && !activeId.startsWith("col:") ? apps.get(activeId) : undefined;
  const activeColumn = activeId?.startsWith("col:") ? board.columns.find((c) => `col:${c.id}` === activeId) : undefined;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        setItems(null);
        setActiveId(null);
      }}
      accessibility={{
        screenReaderInstructions: {
          draggable: "Pressione espaço para pegar. Use as setas para mover e espaço de novo para soltar. Esc cancela.",
        },
      }}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5 overflow-x-auto pb-2">
        <SortableContext items={board.columns.map((c) => `col:${c.id}`)} strategy={horizontalListSortingStrategy}>
          {board.columns.map((column, i) => (
            <BoardColumn
              key={column.id}
              column={column}
              apps={(current[column.id] ?? []).map((id) => apps.get(id)!).filter(Boolean)}
              selectedId={selectedId}
              onOpen={onOpen}
              actions={{ ...actions, onMove: moveColumn }}
              isFirst={i === 0}
              isLast={i === board.columns.length - 1}
            />
          ))}
        </SortableContext>
      </div>
      <DragOverlay>
        {active ? <ApplicationCardView app={active} overlay /> : null}
        {activeColumn ? (
          <div className="flex h-9 w-[236px] items-center gap-2 rounded-[9px] border border-primary bg-card px-2.5 text-[13.5px] font-medium">
            <span className="size-2 rounded-full" style={{ background: activeColumn.color }} />
            {activeColumn.name}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
