import { cn } from "~/lib/cva";

/** Label with a light running around its border. */
export function BadgeAnimated({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span className="bg-border relative inline-grid w-max overflow-hidden rounded-full px-3 py-1">
      <span
        aria-hidden="true"
        className="animate-flip before:animate-rotate absolute inset-0 overflow-hidden rounded-full [mask:linear-gradient(white,transparent_50%)] before:absolute before:[inset:0_auto_auto_50%] before:aspect-square before:w-[200%] before:[translate:-50%_-15%] before:bg-[conic-gradient(from_0deg,transparent_0_340deg,white_360deg)] before:content-[''] motion-reduce:hidden"
      />
      <span
        aria-hidden="true"
        className="bg-bg absolute inset-px rounded-full"
      />
      <span {...props} className={cn("z-10 text-xs font-medium", className)} />
    </span>
  );
}
