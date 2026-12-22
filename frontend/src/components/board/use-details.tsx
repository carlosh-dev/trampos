import { useState } from "react";

import type { Board } from "@/lib/schemas";
import { ApplicationDialog } from "./application-dialog";
import { DetailPanel } from "./detail-panel";

/** Painel lateral de uma candidatura, com edição, para telas que listam candidaturas fora do quadro. */
export function useDetails(board: Board | undefined) {
  const [selectedId, open] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const column = board?.columns.find((c) => c.applications.some((a) => a.id === selectedId));
  const app = column?.applications.find((a) => a.id === selectedId);

  const panel = board && app && (
    <>
      <DetailPanel app={app} column={column} onClose={() => open(null)} onEdit={() => setEditing(true)} />
      <ApplicationDialog open={editing} onOpenChange={setEditing} columns={board.columns} app={app} />
    </>
  );
  return { selectedId, open, panel };
}
