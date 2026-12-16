import type { Metadata } from "next";
import { Columns3, Plus } from "lucide-react";

import { Topbar } from "@/components/layout/topbar";
import { Button } from "@/components/ui/button";
import { ApiStatus } from "./api-status";

export const metadata: Metadata = { title: "Quadro" };

export default function BoardPage() {
  return (
    <>
      <Topbar trail={["Candidaturas", "Quadro"]} />
      <main className="flex flex-1 flex-col gap-4 px-5 pb-5 pt-[18px]">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[280px] flex-1">
            <h1 className="text-2xl font-semibold tracking-tight">Quadro de candidaturas</h1>
            <p className="mt-1 text-[13px] text-muted-foreground">
              O quadro Kanban chega no passo 3. Por enquanto, esta página confirma que o front e a API estão conectados.
            </p>
          </div>
          <Button variant="outline" disabled>
            <Columns3 /> Nova coluna
          </Button>
          <Button disabled>
            <Plus strokeWidth={2.6} /> Nova candidatura
          </Button>
        </div>
        <ApiStatus />
      </main>
    </>
  );
}
