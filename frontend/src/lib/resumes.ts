"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api";
import { resumeSchema } from "@/lib/schemas";

export const resumesKey = ["resumes"] as const;

export function useResumes() {
  return useQuery({
    queryKey: resumesKey,
    queryFn: async () => (await api("/resumes", z.object({ resumes: z.array(resumeSchema) }))).resumes,
  });
}

/** Abre a janela do sistema para escolher um arquivo. Devolve null se a pessoa cancelar. */
export function useAddResume() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => (await api("/resumes", z.object({ resume: resumeSchema.nullable() }), { method: "POST" })).resume,
    onSuccess: () => qc.invalidateQueries({ queryKey: resumesKey }),
  });
}

export function useRenameResume() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      api(`/resumes/${id}`, z.null(), { method: "PATCH", body: JSON.stringify({ name }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: resumesKey }),
  });
}

export function useDeleteResume() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/resumes/${id}`, z.null(), { method: "DELETE" }),
    // As candidaturas que usavam o currículo ficam sem ele, então o quadro também muda.
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: resumesKey }), qc.invalidateQueries({ queryKey: ["board"] })]),
  });
}

/** "open" abre no programa padrão; "save" exporta uma cópia. */
export function useResumeFile() {
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: "open" | "save" }) =>
      api(`/resumes/${id}/${action}`, z.null(), { method: "POST" }),
  });
}
