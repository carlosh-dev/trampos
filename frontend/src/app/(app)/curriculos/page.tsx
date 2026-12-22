import type { Metadata } from "next";

import { Topbar } from "@/components/layout/topbar";
import { ResumesView } from "@/components/resumes/resumes-view";

export const metadata: Metadata = { title: "Currículos" };

export default function ResumesPage() {
  return (
    <>
      <Topbar trail={["Candidaturas", "Currículos"]} />
      <ResumesView />
    </>
  );
}
