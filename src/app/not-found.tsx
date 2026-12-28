import type { Metadata } from "next";
import Link from "next/link";
import { buttonStyles } from "~/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 p-6 text-center">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Page not found
        </h1>
        <p className="text-muted-fg mt-2 leading-relaxed text-balance">
          The address may have changed. All projects are on the home page.
        </p>
      </div>
      <Link className={buttonStyles()} href="/#projects">
        See the projects
      </Link>
    </main>
  );
}
