export function EmptyState({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1.5 py-16 text-center">
      <h2 className="text-base font-medium">{title}</h2>
      <p className="max-w-sm text-[13px] text-muted-foreground">{text}</p>
      <div className="mt-2">{children}</div>
    </div>
  );
}
