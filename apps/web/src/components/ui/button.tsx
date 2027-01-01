import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import Link from "next/link";
import type { ComponentProps } from "react";

const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 font-semibold whitespace-nowrap transition-[color,background-color,transform,scale] duration-150 ease-out outline-none focus-visible:ring-4 focus-visible:ring-accent/25 active:not-disabled:scale-[0.97] disabled:cursor-default [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-accent text-accent-foreground hover:bg-accent-hover disabled:bg-surface-2 disabled:text-muted-foreground",
        soft: "bg-accent-soft text-accent hover:bg-accent/15 disabled:bg-surface-2 disabled:text-muted-foreground",
        outline: "border border-border bg-surface text-foreground hover:bg-surface-2",
        ghost: "text-muted-foreground hover:bg-surface-2 hover:text-foreground",
      },
      size: {
        main: "h-[55px] w-full rounded-[20px] text-lg",
        hero: "h-16 min-w-52 gap-3 rounded-[20px] px-8 text-lg [&_svg]:size-7",
        pill: "h-10 rounded-full px-4 text-base",
        chip: "h-7 rounded-full px-3 text-sm",
        icon: "size-9 rounded-full",
      },
    },
    defaultVariants: { variant: "primary", size: "pill" },
  }
);

export interface ButtonProps
  extends ComponentProps<"button">, VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return (
    <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  );
}

interface ButtonLinkProps
  extends ComponentProps<typeof Link>, VariantProps<typeof buttonVariants> {}

export function ButtonLink({ className, variant, size, ...props }: ButtonLinkProps) {
  return <Link className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
