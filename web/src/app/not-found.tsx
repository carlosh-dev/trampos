import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-[13px] text-muted-foreground">Erro 404</p>
      <h1 className="text-2xl font-semibold tracking-tight">Página não encontrada</h1>
      <p className="max-w-sm text-[13px] text-muted-foreground">O endereço pode ter mudado ou ainda não existe.</p>
      <Button asChild className="mt-2">
        <Link href="/quadro">Voltar para o quadro</Link>
      </Button>
    </main>
  );
}
