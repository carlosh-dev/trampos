import { z } from "zod";

/**
 * Esquemas zod compartilhados entre formulários e respostas da API.
 * Os mesmos limites são validados de novo no servidor em Go.
 */

// ---- Quadro ----

export const WORK_MODELS = { "": "Não informado", remoto: "Remoto", hibrido: "Híbrido", presencial: "Presencial" } as const;
export type WorkModel = keyof typeof WORK_MODELS;

export const interviewSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  at: z.string(),
  url: z.string().nullable(),
  notes: z.string(),
});
export type Interview = z.infer<typeof interviewSchema>;

export const applicationSchema = z.object({
  id: z.uuid(),
  columnId: z.uuid(),
  position: z.number(),
  company: z.string(),
  role: z.string(),
  jobUrl: z.string().nullable(),
  /** Da mais antiga para a mais nova. */
  interviews: z.array(interviewSchema),
  requirements: z.array(z.string()),
  notes: z.string(),
  source: z.string(),
  workModel: z.enum(["", "remoto", "hibrido", "presencial"]),
  favorite: z.boolean(),
  appliedAt: z.string().nullable(),
  resumeId: z.uuid().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Application = z.infer<typeof applicationSchema>;

export const columnSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  color: z.string(),
  position: z.number(),
  applications: z.array(applicationSchema),
});
export type Column = z.infer<typeof columnSchema>;

export const boardSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  columns: z.array(columnSchema),
});
export type Board = z.infer<typeof boardSchema>;

// ---- Currículos ----

export const resumeSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  fileName: z.string(),
  size: z.number(),
  /** Quantas candidaturas usam este currículo. */
  applications: z.number(),
  createdAt: z.string(),
});
export type Resume = z.infer<typeof resumeSchema>;

export const resumeFormSchema = z.object({
  name: z.string().trim().min(1, "Dê um nome para o currículo.").max(120, "Use no máximo 120 caracteres."),
});

// ---- Lembretes ----

export const reminderSchema = z.object({
  id: z.uuid(),
  applicationId: z.uuid().nullable(),
  text: z.string(),
  at: z.string(),
  doneAt: z.string().nullable(),
});
export type Reminder = z.infer<typeof reminderSchema>;

// ---- Formulários ----
// Mesmas regras de internal/httpapi (board_types.go, interview_handlers.go e reminder_handlers.go).

const optionalUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => v === "" || /^https?:\/\/[^\s/]+/i.test(v), "Use um link completo, começando com https://.");

/** Entra como <input type="datetime-local">, no fuso do computador, e sai em UTC. */
const requiredDateTime = z
  .string()
  .refine((v) => !Number.isNaN(new Date(v).getTime()), "Informe a data e a hora.")
  .transform((v) => new Date(v).toISOString());

export const applicationFormSchema = z.object({
  company: z.string().trim().min(1, "Informe a empresa.").max(120, "Texto longo demais."),
  role: z.string().trim().min(1, "Informe o cargo.").max(120, "Texto longo demais."),
  columnId: z.uuid("Escolha uma coluna."),
  jobUrl: optionalUrl,
  appliedAt: z.string().refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Data inválida."),
  requirements: z
    .string()
    .transform((v) => v.split(",").map((r) => r.trim()).filter(Boolean))
    .pipe(z.array(z.string().max(60, "Cada requisito pode ter no máximo 60 caracteres.")).max(30, "Use no máximo 30 requisitos.")),
  source: z.string().trim().max(60, "Texto longo demais."),
  workModel: z.enum(["", "remoto", "hibrido", "presencial"]),
  notes: z.string().max(5000, "Texto longo demais."),
  /** Vazio: nenhum currículo. */
  resumeId: z.union([z.literal(""), z.uuid()]),
  favorite: z.boolean(),
});

export const interviewFormSchema = z.object({
  title: z.string().trim().max(120, "Texto longo demais."),
  at: requiredDateTime,
  url: optionalUrl,
  notes: z.string().trim().max(5000, "Texto longo demais."),
});
export type InterviewFormValues = z.output<typeof interviewFormSchema>;

export const reminderFormSchema = z.object({
  text: z.string().trim().min(1, "Escreva o que lembrar.").max(200, "Texto longo demais."),
  at: requiredDateTime,
  /** Vazio: nenhuma candidatura. */
  applicationId: z.union([z.literal(""), z.uuid()]),
});
export type ReminderFormValues = z.output<typeof reminderFormSchema>;

export const columnFormSchema = z.object({
  name: z.string().trim().min(1, "Dê um nome para a coluna.").max(60, "Use no máximo 60 caracteres."),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Cor inválida."),
});
export type ColumnFormValues = z.infer<typeof columnFormSchema>;
