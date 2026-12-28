interface ProgressProps {
  label: string;
  /** 0 to 1; without it the bar shows that something is going on. */
  value?: number;
}

export function Progress({ label, value }: ProgressProps) {
  return (
    <div
      aria-label={label}
      aria-valuemax={100}
      aria-valuemin={0}
      aria-valuenow={value === undefined ? undefined : Math.round(value * 100)}
      className="progress"
      data-unknown={value === undefined || undefined}
      role="progressbar"
    >
      <span style={value === undefined ? undefined : { scale: `${value} 1` }} />
    </div>
  );
}
