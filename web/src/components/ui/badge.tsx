import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center gap-1 whitespace-nowrap rounded-[5px] border px-1.5 py-px text-[11px] font-medium [&>svg]:size-3",
  {
    variants: {
      variant: {
        default: "border-border bg-secondary text-sidebar-foreground",
        warning: "border-[#4a3912] bg-[#2e2410] text-warning",
        destructive: "border-[#5a1d20] bg-[#3a1518] text-[#fca5a5]",
        success: "border-[#1d4a2c] bg-[#10281a] text-success",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
