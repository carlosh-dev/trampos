import { z } from "zod";

/**
 * Esquemas zod compartilhados entre formulários e respostas da API.
 * Os mesmos limites são validados de novo no servidor em Go.
 */

export const healthSchema = z.object({
  status: z.literal("ok"),
  database: z.enum(["ok", "unavailable", "not_configured"]),
});
export type Health = z.infer<typeof healthSchema>;

// Mesmas regras da validação em Go (api/internal/httpapi/auth_handlers.go).
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Informe um e-mail válido.")),
  password: z.string().min(1, "Informe sua senha."),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  name: z.string().trim().min(1, "Informe seu nome.").max(80, "Use no máximo 80 caracteres."),
  email: z.string().trim().toLowerCase().pipe(z.email("Informe um e-mail válido.")),
  password: z
    .string()
    .min(8, "A senha precisa ter ao menos 8 caracteres.")
    .refine((v) => new TextEncoder().encode(v).length <= 72, "A senha pode ter no máximo 72 caracteres."),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const userSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  name: z.string(),
  createdAt: z.string(),
});
export type User = z.infer<typeof userSchema>;

export const userResponseSchema = z.object({ user: userSchema });

// ---- Quadro ----

export const WORK_MODELS = { "": "Não informado", remoto: "Remoto", hibrido: "Híbrido", presencial: "Presencial" } as const;
export type WorkModel = keyof typeof WORK_MODELS;

export const applicationSchema = z.object({
  id: z.uuid(),
  columnId: z.uuid(),
  position: z.number(),
  company: z.string(),
  role: z.string(),
  jobUrl: z.string().nullable(),
  interviewUrl: z.string().nullable(),
  nextInterviewAt: z.string().nullable(),
  requirements: z.array(z.string()),
  notes: z.string(),
  source: z.string(),
  workModel: z.enum(["", "remoto", "hibrido", "presencial"]),
  favorite: z.boolean(),
  appliedAt: z.string().nullable(),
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

// ---- Formulários ----
// Mesmas regras de api: web/internal/httpapi/board_types.go.

const optionalUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => v === "" || /^https?:\/\/[^\s/]+/i.test(v), "Use um link completo, começando com https://.");

export const applicationFormSchema = z.object({
  company: z.string().trim().min(1, "Informe a empresa.").max(120, "Texto longo demais."),
  role: z.string().trim().min(1, "Informe o cargo.").max(120, "Texto longo demais."),
  columnId: z.uuid("Escolha uma coluna."),
  jobUrl: optionalUrl,
  interviewUrl: optionalUrl,
  /** Valor de <input type="datetime-local">, no fuso do navegador. */
  nextInterviewAt: z.string().refine((v) => v === "" || !Number.isNaN(new Date(v).getTime()), "Data e hora inválidas."),
  appliedAt: z.string().refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Data inválida."),
  requirements: z
    .string()
    .transform((v) => v.split(",").map((r) => r.trim()).filter(Boolean))
    .pipe(z.array(z.string().max(60, "Cada requisito pode ter no máximo 60 caracteres.")).max(30, "Use no máximo 30 requisitos.")),
  source: z.string().trim().max(60, "Texto longo demais."),
  workModel: z.enum(["", "remoto", "hibrido", "presencial"]),
  notes: z.string().max(5000, "Texto longo demais."),
  favorite: z.boolean(),
});
export type ApplicationFormValues = z.output<typeof applicationFormSchema>;

/** Converte o formulário validado para o corpo que a API espera. */
export function toApplicationPayload(v: ApplicationFormValues) {
  return { ...v, nextInterviewAt: v.nextInterviewAt ? new Date(v.nextInterviewAt).toISOString() : "" };
}

export const columnFormSchema = z.object({
  name: z.string().trim().min(1, "Dê um nome para a coluna.").max(60, "Use no máximo 60 caracteres."),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Cor inválida."),
});
export type ColumnFormValues = z.infer<typeof columnFormSchema>;
