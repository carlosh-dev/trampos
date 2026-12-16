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

export const applicationFormSchema = z.object({
  company: z.string().trim().min(1, "Informe a empresa.").max(120),
  role: z.string().trim().min(1, "Informe o cargo.").max(120),
  columnId: z.uuid(),
  jobUrl: z.url("Link inválido.").optional().or(z.literal("")),
  interviewUrl: z.url("Link inválido.").optional().or(z.literal("")),
  nextInterviewAt: z.iso.datetime({ local: true }).optional().or(z.literal("")),
  requirements: z.array(z.string().trim().min(1).max(60)).max(30),
  source: z.string().trim().max(60).optional(),
  notes: z.string().max(5000).optional(),
});
export type ApplicationForm = z.infer<typeof applicationFormSchema>;
