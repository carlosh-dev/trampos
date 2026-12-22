import { Navigate, Outlet, type RouteObject } from "react-router";

import { AgendaView } from "@/components/agenda/agenda-view";
import { BoardView } from "@/components/board/board-view";
import { CompaniesView } from "@/components/companies/companies-view";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { ErrorPage } from "@/components/layout/error-page";
import { SearchProvider } from "@/components/layout/search";
import { Sidebar } from "@/components/layout/sidebar";
import { SettingsView } from "@/components/settings/settings-view";
import { Topbar } from "@/components/layout/topbar";
import { InterviewsView } from "@/components/interviews/interviews-view";
import { MetricsView } from "@/components/metrics/metrics-view";
import { RemindersView } from "@/components/reminders/reminders-view";
import { ResumesView } from "@/components/resumes/resumes-view";

export const routes: RouteObject[] = [
  {
    element: (
      <SearchProvider>
        <div className="flex min-h-svh">
          <Sidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <Outlet />
          </div>
        </div>
      </SearchProvider>
    ),
    children: [
      {
        // Um erro numa página não derruba o menu lateral.
        errorElement: <ErrorPage />,
        children: [
          {
            path: "/painel",
            element: (
              <>
                <Topbar trail={["Visão geral", "Painel"]} />
                <DashboardView />
              </>
            ),
          },
          {
            path: "/agenda",
            element: (
              <>
                <Topbar trail={["Visão geral", "Agenda de entrevistas"]} />
                <AgendaView />
              </>
            ),
          },
          {
            path: "/quadro",
            element: (
              <>
                <Topbar trail={["Candidaturas", "Quadro"]} />
                <BoardView key="quadro" />
              </>
            ),
          },
          {
            path: "/candidaturas",
            element: (
              <>
                <Topbar trail={["Candidaturas", "Todas"]} />
                <BoardView key="lista" initialView="lista" />
              </>
            ),
          },
          {
            path: "/curriculos",
            element: (
              <>
                <Topbar trail={["Candidaturas", "Currículos"]} />
                <ResumesView />
              </>
            ),
          },
          {
            path: "/entrevistas",
            element: (
              <>
                <Topbar trail={["Acompanhamento", "Entrevistas"]} />
                <InterviewsView />
              </>
            ),
          },
          {
            path: "/lembretes",
            element: (
              <>
                <Topbar trail={["Acompanhamento", "Lembretes"]} />
                <RemindersView />
              </>
            ),
          },
          {
            path: "/empresas",
            element: (
              <>
                <Topbar trail={["Candidaturas", "Empresas"]} />
                <CompaniesView />
              </>
            ),
          },
          {
            path: "/metricas",
            element: (
              <>
                <Topbar trail={["Acompanhamento", "Métricas"]} />
                <MetricsView />
              </>
            ),
          },
          {
            path: "/configuracoes",
            element: (
              <>
                <Topbar trail={["App", "Configurações"]} />
                <SettingsView />
              </>
            ),
          },
          { path: "*", element: <Navigate to="/quadro" replace /> },
        ],
      },
    ],
  },
];
