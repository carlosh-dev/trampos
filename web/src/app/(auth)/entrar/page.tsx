import type { Metadata } from "next";
import { Suspense } from "react";

import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage() {
  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Entrar na sua conta</h1>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">
          Acompanhe todas as suas candidaturas em um só lugar.
        </p>
      </div>
      <Suspense>
        <LoginForm />
      </Suspense>
    </>
  );
}
