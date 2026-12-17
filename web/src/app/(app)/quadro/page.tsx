import type { Metadata } from "next";

import { BoardView } from "@/components/board/board-view";
import { Topbar } from "@/components/layout/topbar";

export const metadata: Metadata = { title: "Quadro" };

export default function BoardPage() {
  return (
    <>
      <Topbar trail={["Candidaturas", "Quadro"]} />
      <BoardView />
    </>
  );
}
