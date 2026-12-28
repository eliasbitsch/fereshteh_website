import { Icons } from "~/components/icons";

/** Always in the page, so screen readers announce a message that appears. */
export function FormError({ children }: { children?: React.ReactNode }) {
  return (
    <div aria-live="polite" className="empty:hidden" role="alert">
      {children ? (
        <p className="text-danger flex items-start gap-2 text-sm">
          <Icons.Alert className="mt-0.5 size-4 shrink-0" />
          <span>{children}</span>
        </p>
      ) : null}
    </div>
  );
}
