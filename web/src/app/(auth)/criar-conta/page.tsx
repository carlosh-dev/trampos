import type { Metadata } from "next";

import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Criar conta" };

export default function RegisterPage() {
  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Criar sua conta</h1>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">
          Seu quadro já vem com as colunas Interesse, Aplicado, Entrevista, Oferta e Encerrado.
        </p>
      </div>
      <RegisterForm />
    </>
  );
}
