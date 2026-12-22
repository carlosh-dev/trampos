import { z } from "zod";

/** Cliente da API em Go, que roda dentro do próprio app (internal/httpapi). */
export const API_BASE = "/api/v1";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const errorBody = z.object({ error: z.string(), details: z.unknown().optional() });

export async function api<T>(
  path: string,
  schema: z.ZodType<T>,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });

  const body: unknown = res.status === 204 ? null : await res.json().catch(() => null);

  if (!res.ok) {
    const parsed = errorBody.safeParse(body);
    throw new ApiError(
      res.status,
      parsed.success ? parsed.data.error : `Erro ${res.status}`,
      parsed.success ? parsed.data.details : undefined,
    );
  }

  return schema.parse(body);
}

/** Erros por campo devolvidos pela API (422), no formato { campo: mensagem }. */
export function fieldErrorsFrom(err: unknown): Record<string, string> {
  if (err instanceof ApiError && err.status === 422) {
    const parsed = z.record(z.string(), z.string()).safeParse(err.details);
    if (parsed.success) return parsed.data;
  }
  return {};
}
