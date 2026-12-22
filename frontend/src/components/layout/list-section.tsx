export function ListSection({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[12.5px] text-muted-foreground">{title}</h2>
        {action}
      </div>
      <ul className="overflow-hidden rounded-[10px] border border-sidebar-border bg-card">{children}</ul>
    </section>
  );
}
