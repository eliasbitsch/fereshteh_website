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
      <div className="bg-card flex flex-col gap-6 rounded-xl border p-6 shadow-sm sm:p-8">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          <p className="text-muted-fg mt-1 text-sm">{siteConfig.name}</p>
        </div>
        {children}
      </div>
      <Link
        className="text-muted-fg hover:text-fg focus-visible:ring-primary inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-sm outline-hidden focus-visible:ring-2"
        href="/"
      >
        <Icons.ChevronLeft className="size-4" />
        Back to the website
      </Link>
    </main>
  );
}
