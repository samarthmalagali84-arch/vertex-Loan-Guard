import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#05030a] disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]",
  {
    variants: {
      variant: {
        default:
          "bb-purple-cta text-white",
        brand:
          "bb-purple-cta text-white border border-purple-400/50",
        gold:
          "bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-600 text-slate-950 font-bold shadow-[0_0_24px_-4px_rgba(245,158,11,0.55)] hover:brightness-110",
        destructive:
          "bg-rose-600/90 text-white border border-rose-400/40 shadow-sm hover:bg-rose-600",
        outline:
          "border border-purple-500/35 bg-[#120d24]/60 backdrop-blur-md text-white hover:border-purple-400/65 hover:bg-purple-950/50",
        secondary:
          "bg-purple-950/60 text-purple-100 border border-purple-500/25 hover:bg-purple-900/60",
        ghost:
          "text-purple-100 hover:bg-purple-500/15 hover:text-white",
        link:
          "text-purple-300 underline-offset-4 hover:underline",
        cyber:
          "border border-purple-400/45 bg-purple-950/55 text-purple-100 shadow-[0_0_20px_-6px_rgba(168,85,247,0.45)] hover:border-purple-300/70 hover:bg-purple-900/60",
      },
      size: {
        default: "h-11 sm:h-10 px-4 py-2 text-[13px] sm:text-sm",
        sm: "h-9 sm:h-8 rounded-lg px-3 text-xs",
        lg: "h-11 sm:h-12 rounded-xl px-5 sm:px-7 text-sm sm:text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
