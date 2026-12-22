import { Button } from "@/components/ui/button";

export function ErrorPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-xl font-semibold tracking-tight">Algo deu errado</h1>
      <p className="max-w-sm text-[13px] text-muted-foreground">
        Não foi possível mostrar esta página. Tente de novo; se continuar, feche e abra o app.
      </p>
      <Button onClick={() => window.location.reload()} className="mt-2">
        Tentar de novo
      </Button>
    </main>
  );
}
