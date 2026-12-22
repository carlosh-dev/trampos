import type { Metadata } from "next";

import { BoardView } from "@/components/board/board-view";
import { Topbar } from "@/components/layout/topbar";

export const metadata: Metadata = { title: "Todas as candidaturas" };

export default function ApplicationsPage() {
  return (
    <>
      <Topbar trail={["Candidaturas", "Todas"]} />
      <BoardView initialView="lista" />
    </>
  );
}
