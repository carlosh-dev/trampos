import type { Application, Board, Interview } from "@/lib/schemas";

export const columnId = "0b0f7c1e-6f0a-4c43-9a53-0d6f0f2f7a11";

export function makeApplication(patch: Partial<Application> = {}): Application {
  return {
    id: crypto.randomUUID(),
    columnId,
    position: 1000,
    company: "Nimbus",
    role: "Dev",
    jobUrl: null,
    interviews: [],
    requirements: [],
    notes: "",
    source: "",
    workModel: "",
    favorite: false,
    appliedAt: null,
    resumeId: null,
    createdAt: "2026-12-01T12:00:00Z",
    updatedAt: "2026-12-01T12:00:00Z",
    ...patch,
  };
}

export function makeInterview(at: string, patch: Partial<Interview> = {}): Interview {
  return { id: crypto.randomUUID(), title: "", at, url: null, notes: "", ...patch };
}

export function makeBoard(applications: Application[]): Board {
  return {
    id: "5a5b3a55-3c0f-4d39-8f0e-1b8a8e1f0c22",
    name: "Minhas candidaturas",
    columns: [{ id: columnId, name: "Interesse", color: "#8B8B93", position: 1000, applications }],
  };
}
