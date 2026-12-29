import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 sm:px-3 py-0.5 text-[11px] sm:text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-sky-500 max-w-full",
  {
    variants: {
      variant: {
        default: "border-sky-200 bg-sky-50 text-sky-800 shadow-sm",
        brand: "border-sky-200 bg-sky-100/90 text-sky-800",
        gold: "border-amber-300 bg-amber-50 text-amber-800",
        secondary: "border-slate-200 bg-slate-100 text-slate-700",
        destructive: "border-rose-200 bg-rose-50 text-rose-800",
        outline: "border-slate-300 bg-white text-slate-700",
        glow: "border-sky-300 bg-sky-50 text-sky-900 shadow-sm",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
