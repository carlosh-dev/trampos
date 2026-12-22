import { CircleAlert } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = React.ComponentProps<typeof Input> & {
  name: string;
  label: string;
  error?: string;
  hint?: React.ReactNode;
};

export function FormField({ name, label, error, hint, id, ...input }: Props) {
  const inputId = id ?? name;
  const errorId = `${inputId}-erro`;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <Label htmlFor={inputId}>{label}</Label>
        {hint}
      </div>
      <Input
        id={inputId}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="h-[38px]"
        {...input}
      />
      {error && (
        <p id={errorId} className="flex items-center gap-1.5 text-xs text-destructive">
          <CircleAlert className="size-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md border border-[#5a1d20] bg-[#3a1518] px-3 py-2 text-[13px] text-[#fca5a5]">
      {message}
    </p>
  );
}
