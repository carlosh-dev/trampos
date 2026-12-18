"use client";

import Link from "next/link";
import { useState } from "react";

import { FormError, FormField } from "@/components/auth/form-field";
import { Button } from "@/components/ui/button";
import { fieldErrorsFrom, useRegister } from "@/lib/auth";
import { registerSchema } from "@/lib/schemas";

type Errors = Partial<Record<"name" | "email" | "password", string>>;

export function RegisterForm() {
  const register = useRegister();
  const [errors, setErrors] = useState<Errors>({});

  // Erros por campo que vieram da API (ex.: e-mail já cadastrado) somam-se aos do zod.
  const serverErrors = fieldErrorsFrom(register.error) as Errors;
  const shown = { ...serverErrors, ...errors };
  const generalError = register.error && Object.keys(serverErrors).length === 0 ? register.error.message : undefined;

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = registerSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [i.path[0], i.message])) as Errors);
      return;
    }
    setErrors({});
    register.mutate(parsed.data);
  }

  // method="post": se o JS ainda não carregou, a senha não vai parar na URL.
  return (
    <form noValidate method="post" onSubmit={onSubmit} className="flex flex-col gap-3">
      <FormError message={generalError} />
      <FormField name="name" label="Nome" autoComplete="name" placeholder="Como quer ser chamado" error={shown.name} />
      <FormField name="email" label="E-mail" type="email" autoComplete="email" placeholder="voce@exemplo.com" error={shown.email} />
      <FormField
        name="password"
        label="Senha"
        type="password"
        autoComplete="new-password"
        placeholder="Ao menos 8 caracteres"
        error={shown.password}
      />
      <Button type="submit" size="lg" className="mt-1 h-10" disabled={register.isPending}>
        {register.isPending ? "Criando conta…" : "Criar conta"}
      </Button>
      <p className="text-center text-[13px] text-muted-foreground">
        Já tem conta?{" "}
        <Link href="/entrar" className="text-primary hover:text-[#fef08a]">
          Entrar
        </Link>
      </p>
    </form>
  );
}
