"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api";
import { resumesKey } from "@/lib/resumes";
import {
  applicationSchema,
  boardSchema,
  columnSchema,
  type Application,
  type Board,
  type Column,
} from "@/lib/schemas";

export const boardKey = ["board"] as const;

export function useBoard() {
  return useQuery({
    queryKey: boardKey,
    queryFn: async () => (await api("/board", z.object({ board: boardSchema }))).board,
  });
}

// ---- Posições ----
// Cada item tem uma posição decimal. Para colocar entre dois vizinhos usamos o
// ponto médio, então só o item movido é gravado.

const STEP = 1000;

export function positionBetween(before?: number, after?: number) {
  if (before === undefined && after === undefined) return STEP;
  if (before === undefined) return after! / 2;
  if (after === undefined) return before + STEP;
  return (before + after) / 2;
}

const byPosition = <T extends { position: number }>(a: T, b: T) => a.position - b.position;

// ---- Atualização otimista ----
// Cada mutação altera o cache do quadro na hora, desfaz se a API falhar e
// sincroniza com o servidor no fim.

function useBoardMutation<TVars, TResult>(
  mutationFn: (vars: TVars) => Promise<TResult>,
  optimistic: (board: Board, vars: TVars) => Board,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onMutate: async (vars: TVars) => {
      await qc.cancelQueries({ queryKey: boardKey });
      const previous = qc.getQueryData<Board>(boardKey);
      if (previous) qc.setQueryData<Board>(boardKey, optimistic(previous, vars));
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(boardKey, ctx.previous);
    },
    onSettled: () => {
      // A lista de currículos mostra quantas candidaturas usam cada um.
      void qc.invalidateQueries({ queryKey: resumesKey });
      return qc.invalidateQueries({ queryKey: boardKey });
    },
  });
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

// ---- Candidaturas ----

export type ApplicationPayload = Partial<Omit<Application, "id" | "createdAt" | "updatedAt" | "nextInterviewAt" | "resumeId">> & {
  nextInterviewAt?: string;
  /** "" desvincula. */
  resumeId?: string;
};

export function useCreateApplication() {
  return useBoardMutation(
    (body: ApplicationPayload & { columnId: string }) =>
      api("/applications", z.object({ application: applicationSchema }), json("POST", body)),
    (board) => board, // o card só aparece com o id real, depois da resposta
  );
}

export function useUpdateApplication() {
  return useBoardMutation(
    ({ id, ...body }: ApplicationPayload & { id: string }) =>
      api(`/applications/${id}`, z.object({ application: applicationSchema }), json("PATCH", body)),
    (board, { id, ...patch }) => {
      const current = board.columns.flatMap((c) => c.applications).find((a) => a.id === id);
      if (!current) return board;
      const next: Application = {
        ...current,
        ...patch,
        nextInterviewAt: patch.nextInterviewAt === undefined ? current.nextInterviewAt : patch.nextInterviewAt || null,
        resumeId: patch.resumeId === undefined ? current.resumeId : patch.resumeId || null,
      } as Application;
      return {
        ...board,
        columns: board.columns.map((c) => {
          const apps = c.applications.filter((a) => a.id !== id);
          if (c.id === next.columnId) apps.push(next);
          return { ...c, applications: apps.sort(byPosition) };
        }),
      };
    },
  );
}

export function useDeleteApplication() {
  return useBoardMutation(
    (id: string) => api(`/applications/${id}`, z.null(), json("DELETE")),
    (board, id) => ({
      ...board,
      columns: board.columns.map((c) => ({ ...c, applications: c.applications.filter((a) => a.id !== id) })),
    }),
  );
}

// ---- Colunas ----

export function useCreateColumn() {
  return useBoardMutation(
    (body: { name: string; color: string }) =>
      api("/columns", z.object({ column: columnSchema }), json("POST", body)),
    (board) => board,
  );
}

export function useUpdateColumn() {
  return useBoardMutation(
    ({ id, ...body }: Partial<Pick<Column, "name" | "color" | "position">> & { id: string }) =>
      api(`/columns/${id}`, z.object({ column: columnSchema }), json("PATCH", body)),
    (board, { id, ...patch }) => ({
      ...board,
      columns: board.columns.map((c) => (c.id === id ? { ...c, ...patch } : c)).sort(byPosition),
    }),
  );
}

export function useDeleteColumn() {
  return useBoardMutation(
    (id: string) => api(`/columns/${id}`, z.null(), json("DELETE")),
    (board, id) => ({ ...board, columns: board.columns.filter((c) => c.id !== id) }),
  );
}
