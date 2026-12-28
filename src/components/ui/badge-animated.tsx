import { cn } from "~/lib/cva";

/** Label with a light running around its border. */
export function BadgeAnimated({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span className="relative inline-grid w-max overflow-hidden rounded-full bg-border px-3 py-1">
      <span
        aria-hidden="true"
        className="absolute inset-0 animate-flip overflow-hidden rounded-full [mask:linear-gradient(white,transparent_50%)] before:absolute before:aspect-square before:w-[200%] before:animate-rotate before:bg-[conic-gradient(from_0deg,transparent_0_340deg,white_360deg)] before:content-[''] before:[inset:0_auto_auto_50%] before:[translate:-50%_-15%] motion-reduce:hidden"
      />
      <span
        aria-hidden="true"
        className="absolute inset-px rounded-full bg-bg"
      />
      <span
        {...props}
        className={cn("z-10 font-medium text-xs", className)}
      />
    </span>
  );
}
