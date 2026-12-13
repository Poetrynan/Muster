import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97]",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_6px_18px_-4px_color-mix(in_srgb,var(--color-primary)_55%,transparent),inset_0_1px_0_rgba(255,255,255,0.35)] hover:brightness-105",
        destructive:
          "bg-destructive text-destructive-foreground shadow-[0_6px_18px_-4px_rgba(220,38,38,0.45),inset_0_1px_0_rgba(255,255,255,0.28)] hover:brightness-105",
        outline:
          "glass-surface text-foreground hover:bg-white/80 dark:hover:bg-white/15",
        secondary:
          "bg-secondary/90 backdrop-blur-md text-secondary-foreground border border-border/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] hover:bg-secondary",
        ghost:
          "text-foreground hover:bg-secondary/75 hover:backdrop-blur-md",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 px-3 text-xs",
        lg: "h-12 px-8",
        icon: "h-10 w-10 p-0",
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
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
