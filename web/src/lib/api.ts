import { z } from "zod";

/** Cliente HTTP da API em Go, servida pelos route.go em src/app/api/v1. */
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
    credentials: "include",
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
