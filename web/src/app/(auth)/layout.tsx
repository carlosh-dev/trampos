import { BriefcaseBusiness } from "lucide-react";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex min-h-svh items-center justify-center px-4 py-12">
      <div className="flex w-full max-w-[400px] flex-col gap-5 rounded-2xl border border-sidebar-border bg-sidebar p-7">
        <div className="flex items-center gap-2.5">
          <div className="flex size-[34px] items-center justify-center rounded-[9px] bg-primary text-primary-foreground">
            <BriefcaseBusiness className="size-[18px]" strokeWidth={2.2} />
          </div>
          <span className="text-base font-semibold">Trampos</span>
        </div>
        {children}
      </div>
    </main>
  );
}
