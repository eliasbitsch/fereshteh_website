import { cva, cn, type VariantProps } from "~/lib/cva";

export const buttonStyles = cva(
  [
    "inline-flex shrink-0 cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium text-sm",
    "transition-[color,background-color,border-color,box-shadow,transform] duration-150 ease-out active:scale-[0.97]",
    "outline-hidden ring-offset-2 ring-offset-bg focus-visible:ring-2 focus-visible:ring-primary",
    "disabled:cursor-default disabled:opacity-50 disabled:active:scale-100",
  ],
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-fg shadow-sm hover:bg-primary/90",
        danger: "bg-danger text-danger-fg shadow-sm hover:bg-danger/90",
        outline:
          "border border-input bg-bg shadow-xs hover:bg-accent hover:text-accent-fg",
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
