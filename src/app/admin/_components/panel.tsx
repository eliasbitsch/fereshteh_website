interface PanelProps {
  action?: React.ReactNode;
  children: React.ReactNode;
  description?: React.ReactNode;
  title: string;
}

/** Everything about one thing, on one card. */
export function Panel({ title, description, action, children }: PanelProps) {
  return (
    <section
      aria-label={title}
      className="bg-card rounded-xl border p-4 shadow-sm sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-60">
          <h2 className="text-base font-semibold">{title}</h2>
          {description ? (
            <p className="text-muted-fg mt-1 max-w-prose text-sm leading-relaxed">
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
