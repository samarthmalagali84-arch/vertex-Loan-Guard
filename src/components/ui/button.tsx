import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]",
  {
    variants: {
      variant: {
        default: "bb-blue-cta text-white",
        brand: "bb-blue-cta text-white border border-sky-400/40",
        gold: "bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-600 text-slate-950 font-bold shadow-md hover:brightness-110",
        destructive:
          "bg-rose-600 text-white border border-rose-500 shadow-sm hover:bg-rose-700",
        outline:
          "border border-slate-300 bg-white text-slate-800 hover:border-sky-400 hover:text-sky-800 hover:bg-sky-50",
        secondary:
          "bg-slate-100 text-slate-800 border border-slate-200 hover:bg-sky-50 hover:text-sky-800",
        ghost: "text-slate-700 hover:bg-sky-50 hover:text-sky-900",
        link: "text-sky-700 underline-offset-4 hover:underline",
        cyber:
          "border border-sky-300 bg-sky-50 text-sky-900 shadow-sm hover:border-sky-400 hover:bg-sky-100",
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
