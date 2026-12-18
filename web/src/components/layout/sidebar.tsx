"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Columns3,
  LayoutGrid,
  List,
  LogOut,
  Mic,
  Search,
  Settings,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { useLogout, useMe } from "@/lib/auth";
import { useSearch } from "./search";
import { cn } from "@/lib/utils";

/** `soon`: página ainda não construída, aparece desativada. */
type NavItem = { label: string; href: string; icon: LucideIcon; soon?: boolean };

const groups: { title: string; items: NavItem[] }[] = [
  {
    title: "Visão geral",
    items: [
      { label: "Painel", href: "/painel", soon: true, icon: LayoutGrid },
      { label: "Agenda de entrevistas", href: "/agenda", soon: true, icon: CalendarDays },
    ],
  },
  {
    title: "Candidaturas",
    items: [
      { label: "Quadro", href: "/quadro", icon: Columns3 },
      { label: "Todas as candidaturas", href: "/candidaturas", icon: List },
      { label: "Empresas", href: "/empresas", soon: true, icon: Building2 },
    ],
  },
  {
    title: "Acompanhamento",
    items: [
      { label: "Entrevistas", href: "/entrevistas", soon: true, icon: Mic },
      { label: "Lembretes", href: "/lembretes", soon: true, icon: Bell },
      { label: "Métricas", href: "/metricas", soon: true, icon: BarChart3 },
    ],
  },
  { title: "Conta", items: [{ label: "Configurações", href: "/configuracoes", soon: true, icon: Settings }] },
];

export function Sidebar() {
  const pathname = usePathname();
  const { query, setQuery, inputRef } = useSearch();

  return (
    <nav
      aria-label="Menu principal"
      className="flex w-[232px] shrink-0 flex-col gap-3.5 border-r border-sidebar-border bg-sidebar px-2.5 py-3.5 max-md:hidden"
    >
      <div className="flex items-center gap-2.5 px-1.5 py-0.5">
        <div className="flex size-[30px] items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <BriefcaseBusiness className="size-4" strokeWidth={2.2} />
        </div>
        <div className="leading-tight">
          <div className="text-[15px] font-semibold">Trampos</div>
          <div className="text-xs text-muted-foreground">Minha busca</div>
        </div>
      </div>

      <label className="flex h-8 items-center gap-2 rounded-lg border border-border bg-[#17171a] px-2">
        <Search className="size-3.5 text-muted-foreground" />
        <span className="sr-only">Buscar</span>
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setQuery("")}
          placeholder="Buscar candidaturas"
          className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
        />
        <kbd className="rounded border border-[#2a2a2f] px-1.5 text-[11px] text-muted-foreground">⌘K</kbd>
      </label>

      {groups.map((group) => (
        <div key={group.title} className="flex flex-col gap-px">
          <div className="px-2 py-1 text-[11px] font-medium text-muted-foreground">{group.title}</div>
          {group.items.map((item) => {
            const active = pathname.startsWith(item.href);
            if (item.soon) {
              return (
                <span
                  key={item.href}
                  aria-disabled
                  title="Em breve"
                  className="flex h-8 cursor-default items-center gap-2.5 rounded-[7px] px-2 text-[13.5px] text-[#55555c]"
                >
                  <item.icon className="size-4" strokeWidth={1.8} />
                  <span className="flex-1">{item.label}</span>
                  <span className="text-[10.5px]">em breve</span>
                </span>
              );
            }
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-8 items-center gap-2.5 rounded-[7px] px-2 text-[13.5px] text-sidebar-foreground transition-colors hover:bg-[#1c1c1f]",
                  active && "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
                )}
              >
                <item.icon className="size-4" strokeWidth={1.8} />
                <span className="flex-1">{item.label}</span>
              </Link>
            );
          })}
        </div>
      ))}

      <UserMenu />
    </nav>
  );
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

function UserMenu() {
  const { data: user } = useMe();
  const logout = useLogout();

  return (
    <div className="mt-auto flex items-center gap-2.5 border-t border-sidebar-border px-1.5 pt-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#2a2a2f] text-xs font-semibold">
        {user ? initials(user.name) : ""}
      </span>
      <div className="min-w-0 flex-1 leading-snug">
        <div className="truncate text-[13px] font-medium">{user?.name ?? "…"}</div>
        <div className="truncate text-xs text-muted-foreground">{user?.email}</div>
      </div>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Sair"
        title="Sair"
        onClick={() => logout.mutate()}
        disabled={logout.isPending}
      >
        <LogOut className="size-4" />
      </Button>
    </div>
  );
}
