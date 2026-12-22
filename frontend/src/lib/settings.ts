import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api";

const settingsSchema = z.object({
  settings: z.object({
    /** Antecedência do aviso de entrevista, em minutos. Zero: não avisar. */
    interviewLead: z.number(),
    dataDir: z.string(),
  }),
});
const settingsKey = ["settings"] as const;

/** As mesmas opções aceitas pela API (leadLabels em settings_handlers.go). */
export const leadOptions = [
  { minutes: 0, label: "Não avisar" },
  { minutes: 15, label: "15 minutos antes" },
  { minutes: 30, label: "30 minutos antes" },
  { minutes: 60, label: "1 hora antes" },
  { minutes: 120, label: "2 horas antes" },
  { minutes: 1440, label: "1 dia antes" },
];

export function useSettings() {
  return useQuery({ queryKey: settingsKey, queryFn: async () => (await api("/settings", settingsSchema)).settings });
}

export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { interviewLead: number }) =>
      (await api("/settings", settingsSchema, { method: "PATCH", body: JSON.stringify(body) })).settings,
    onSuccess: (settings) => qc.setQueryData(settingsKey, settings),
  });
}

export function useOpenDataDir() {
  return useMutation({ mutationFn: () => api("/data-dir/open", z.null(), { method: "POST" }) });
}

/** Devolve o caminho salvo, ou null se a pessoa cancelou. */
export function useSaveBackup() {
  return useMutation({
    mutationFn: async () => (await api("/backup", z.object({ path: z.string().nullable() }), { method: "POST" })).path,
  });
}
