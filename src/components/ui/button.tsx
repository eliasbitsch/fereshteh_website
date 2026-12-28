import type { VariantProps } from "~/lib/cva";
import { cn, cva } from "~/lib/cva";

export const buttonStyles = cva(
  [
    "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap select-none",
    "transition-[color,background-color,border-color,box-shadow,transform] duration-150 ease-out active:scale-[0.97]",
    "ring-offset-bg focus-visible:ring-primary ring-offset-2 outline-hidden focus-visible:ring-2",
    "disabled:cursor-default disabled:opacity-50 disabled:active:scale-100",
  ],
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-fg hover:bg-primary/90 shadow-sm",
        danger: "bg-danger text-danger-fg hover:bg-danger/90 shadow-sm",
        outline:
          "border-input bg-bg hover:bg-accent hover:text-accent-fg border shadow-xs",
        ghost: "hover:bg-accent hover:text-accent-fg",
      },
      size: {
        default: "h-10 px-4 sm:h-9",
        sm: "h-8 px-3 text-xs",
        icon: "size-10 sm:size-9",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

type Styles = VariantProps<typeof buttonStyles>;

export interface ButtonProps extends React.ComponentProps<"button">, Styles {}

export function Button({
  className,
  variant,
  size,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      className={cn(buttonStyles({ variant, size }), className)}
      type={type}
    />
  );
}

export interface LinkButtonProps extends React.ComponentProps<"a">, Styles {}

export function LinkButton({
  className,
  variant,
  size,
  ...props
}: LinkButtonProps) {
  return (
    <a {...props} className={cn(buttonStyles({ variant, size }), className)} />
  );
}
