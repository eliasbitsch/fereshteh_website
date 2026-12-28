import Link from "next/link";
import { Icons } from "~/components/icons";
import { siteConfig } from "~/config/site";

/** Frame of the pages before the editor: sign in and new password. */
export function EntryCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-4 py-10">
      <div className="flex flex-col gap-6 rounded-xl border bg-card p-6 shadow-sm sm:p-8">
        <div>
          <h1 className="font-semibold text-xl tracking-tight">{title}</h1>
          <p className="mt-1 text-muted-fg text-sm">{siteConfig.name}</p>
        </div>
        {children}
      </div>
      <Link
        className="inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-muted-fg text-sm outline-hidden hover:text-fg focus-visible:ring-2 focus-visible:ring-primary"
        href="/"
      >
        <Icons.ChevronLeft className="size-4" />
        Back to the website
      </Link>
    </main>
  );
}
