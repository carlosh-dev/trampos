"use client";

import { useQuery } from "@tanstack/react-query";

import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";
import { healthSchema } from "@/lib/schemas";

export function ApiStatus() {
  const { data, error, isPending } = useQuery({
    queryKey: ["health"],
    queryFn: () => api("/health", healthSchema),
  });

  const db = data?.database;

  return (
    <Card className="max-w-md">
      <CardHeader>
        <CardTitle>Status da API</CardTitle>
        <CardDescription>Resposta de GET /api/v1/health, servida por uma rota em Go.</CardDescription>
      </CardHeader>
      <div className="flex flex-wrap gap-2">
        {isPending && <Badge>Verificando…</Badge>}
        {error && <Badge variant="destructive">API indisponível</Badge>}
        {data && <Badge variant="success">API ok</Badge>}
        {db === "ok" && <Badge variant="success">Banco ok</Badge>}
        {db === "unavailable" && <Badge variant="destructive">Banco indisponível</Badge>}
        {db === "not_configured" && <Badge variant="warning">DATABASE_URL não configurada</Badge>}
      </div>
    </Card>
  );
}
