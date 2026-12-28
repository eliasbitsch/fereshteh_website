interface PanelProps {
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}

/** Everything about one thing, on one card. */
export function Panel({ title, description, action, children }: PanelProps) {
  return (
    <section
      aria-label={title}
      className="rounded-xl border bg-card p-4 shadow-sm sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h2 className="font-semibold text-base">{title}</h2>
          {description ? (
            <p className="mt-1 max-w-prose text-muted-fg text-sm leading-relaxed">
              {description}
            </p>
          ) : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
