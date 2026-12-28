"use client";

import React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/cn";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-control font-semibold whitespace-nowrap transition-colors disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
  {
    variants: {
      variant: {
        primary: "bg-brand text-brand-fg hover:bg-brand-hover",
        accent: "bg-accent text-accent-fg hover:bg-accent-hover",
        secondary: "bg-surface text-ink-soft border border-line hover:bg-surface-muted",
        ghost: "text-ink-soft hover:bg-surface-muted",
        danger: "bg-danger text-white hover:opacity-90",
        "danger-soft": "bg-danger-soft text-danger hover:opacity-80",
      },
      size: {
        sm: "min-h-[36px] h-9 px-3 text-xs",
        md: "min-h-[40px] h-10 px-4 text-sm",
        icon: "min-h-[40px] min-w-[40px] h-10 w-10 text-sm",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
