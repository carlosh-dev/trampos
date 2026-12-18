"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { FormError, FormField } from "@/components/auth/form-field";
import { Button } from "@/components/ui/button";
import { useLogin } from "@/lib/auth";
import { loginSchema } from "@/lib/schemas";

type Errors = Partial<Record<"email" | "password", string>>;

export function LoginForm() {
  const next = useSearchParams().get("next");
  const login = useLogin(next);
  const [errors, setErrors] = useState<Errors>({});

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = loginSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [i.path[0], i.message])) as Errors);
      return;
    }
    setErrors({});
    login.mutate(parsed.data);
  }

  // method="post": se o JS ainda não carregou, a senha não vai parar na URL.
  return (
    <form noValidate method="post" onSubmit={onSubmit} className="flex flex-col gap-3">
      <FormError message={login.error?.message} />
      <FormField name="email" label="E-mail" type="email" autoComplete="email" placeholder="voce@exemplo.com" error={errors.email} />
      <FormField
        name="password"
        label="Senha"
        type="password"
        autoComplete="current-password"
        placeholder="Sua senha"
        error={errors.password}
      />
      <Button type="submit" size="lg" className="mt-1 h-10" disabled={login.isPending}>
        {login.isPending ? "Entrando…" : "Entrar"}
      </Button>
      <p className="text-center text-[13px] text-muted-foreground">
        Ainda não tem conta?{" "}
        <Link href="/criar-conta" className="text-primary hover:text-[#fef08a]">
          Criar conta
        </Link>
      </p>
    </form>
  );
}
