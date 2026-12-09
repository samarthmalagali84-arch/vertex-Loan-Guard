import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 sm:px-3 py-0.5 text-[11px] sm:text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-purple-400 focus-visible:ring-offset-2 max-w-full",
  {
    variants: {
      variant: {
        default:
          "border-purple-400/40 bg-purple-600/25 text-purple-100 shadow-sm",
        brand:
          "border-purple-400/45 bg-purple-500/15 text-purple-200 shadow-[0_0_16px_-4px_rgba(168,85,247,0.45)]",
        gold:
          "border-amber-400/45 bg-amber-500/15 text-amber-200 shadow-[0_0_16px_-4px_rgba(245,158,11,0.4)]",
        secondary:
          "border-purple-500/25 bg-purple-950/60 text-purple-200/85",
        destructive:
          "border-rose-500/45 bg-rose-500/20 text-rose-200",
        outline:
          "border-purple-400/35 bg-transparent text-purple-100",
        glow:
          "border-purple-400/60 bg-purple-500/20 text-purple-100 shadow-[0_0_16px_rgba(168,85,247,0.45)]",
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
