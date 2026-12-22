import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api";
import { reminderSchema, type Reminder, type ReminderFormValues } from "@/lib/schemas";

export const remindersKey = ["reminders"] as const;

const listSchema = z.object({
  reminders: z.array(reminderSchema),
  /** O sistema não deixa o app avisar. */
  alertsBlocked: z.boolean(),
});
const oneSchema = z.object({ reminder: reminderSchema });

export function useReminders() {
  return useQuery({ queryKey: remindersKey, queryFn: () => api("/reminders", listSchema) });
}

function useReminderMutation<TVars, TResult>(mutationFn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn, onSettled: () => qc.invalidateQueries({ queryKey: remindersKey }) });
}

export function useCreateReminder() {
  return useReminderMutation((body: ReminderFormValues) => api("/reminders", oneSchema, { method: "POST", body: JSON.stringify(body) }));
}

export function useUpdateReminder() {
  return useReminderMutation(({ id, ...body }: Partial<ReminderFormValues> & { id: string; done?: boolean }) =>
    api(`/reminders/${id}`, oneSchema, { method: "PATCH", body: JSON.stringify(body) }),
  );
}

export function useDeleteReminder() {
  return useReminderMutation((id: string) => api(`/reminders/${id}`, z.null(), { method: "DELETE" }));
}

export const isOverdue = (r: Reminder, now: number) => !r.doneAt && Date.parse(r.at) <= now;

/** Separa por urgência. Os concluídos vêm do mais recente para o mais antigo. */
export function groupReminders(reminders: Reminder[], now: number) {
  const open = reminders.filter((r) => !r.doneAt);
  const today = new Date(now).toDateString();
  const isToday = (r: Reminder) => new Date(r.at).toDateString() === today;
  return {
    overdue: open.filter((r) => isOverdue(r, now)),
    today: open.filter((r) => !isOverdue(r, now) && isToday(r)),
    later: open.filter((r) => !isOverdue(r, now) && !isToday(r)),
    done: reminders.filter((r) => r.doneAt).sort((a, b) => b.doneAt!.localeCompare(a.doneAt!)),
  };
}
