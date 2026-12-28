"use client";

import { Button } from "~/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 p-6 text-center">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          This page did not load
        </h1>
        <p className="text-muted-fg mt-2 leading-relaxed text-balance">
          Something went wrong on our side. Trying again usually helps.
        </p>
      </div>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
