"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { z } from "zod";

import { api, ApiError } from "@/lib/api";
import { userResponseSchema, type LoginInput, type RegisterInput } from "@/lib/schemas";

export const meKey = ["auth", "me"] as const;

/** Usuário logado. Retorna null quando não há sessão válida. */
export function useMe() {
  return useQuery({
    queryKey: meKey,
    queryFn: async () => {
      try {
        return (await api("/auth/me", userResponseSchema)).user;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
    staleTime: 5 * 60_000,
  });
}

/** Só aceita destinos internos, para o ?next= não virar redirecionamento aberto. */
function safeNext(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/quadro";
}

export function useLogin(next: string | null) {
  const qc = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: (input: LoginInput) =>
      api("/auth/login", userResponseSchema, { method: "POST", body: JSON.stringify(input) }),
    onSuccess: ({ user }) => {
      qc.setQueryData(meKey, user);
      router.replace(safeNext(next));
      router.refresh();
    },
  });
}

export function useRegister() {
  const qc = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: (input: RegisterInput) =>
      api("/auth/register", userResponseSchema, { method: "POST", body: JSON.stringify(input) }),
    onSuccess: ({ user }) => {
      qc.setQueryData(meKey, user);
      router.replace("/quadro");
      router.refresh();
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: () => api("/auth/logout", z.null(), { method: "POST" }),
    onSettled: () => {
      qc.clear();
      router.replace("/entrar");
      router.refresh();
    },
  });
}

/** Erros por campo devolvidos pela API (422), no formato { campo: mensagem }. */
export function fieldErrorsFrom(err: unknown): Record<string, string> {
  if (err instanceof ApiError && err.status === 422) {
    const parsed = z.record(z.string(), z.string()).safeParse(err.details);
    if (parsed.success) return parsed.data;
  }
  return {};
}
