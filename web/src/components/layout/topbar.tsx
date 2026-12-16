import { Bell, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";

export function Topbar({ trail }: { trail: string[] }) {
  return (
    <header className="flex h-[52px] items-center gap-3 border-b border-sidebar-border px-5">
      <nav aria-label="Você está em" className="flex flex-1 items-center gap-2 text-[13.5px]">
        {trail.map((part, i) => (
          <span key={part} className="flex items-center gap-2">
            {i > 0 && <ChevronRight className="size-3.5 text-[#55555c]" />}
            <span className={i === trail.length - 1 ? "font-medium text-foreground" : "text-muted-foreground"}>
              {part}
            </span>
          </span>
        ))}
      </nav>
      <Button variant="ghost" size="icon" aria-label="Notificações">
        <Bell className="size-4" />
      </Button>
    </header>
  );
}
