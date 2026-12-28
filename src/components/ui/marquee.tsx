interface MarqueeProps {
  /** Shown once for screen readers and keyboard, repeated for the loop. */
  items: { key: string; content: React.ReactNode; copy: React.ReactNode }[];
}

/** Endless row; stands still on hover, on focus and with reduced motion. */
export function Marquee({ items }: MarqueeProps) {
  const rows = [0, 1, 2, 3];
  return (
    <div className="marquee">
      {rows.map((row) => (
        <ul
          aria-hidden={row > 0 || undefined}
          className={`marquee-row ${row > 0 ? "marquee-copy" : ""}`}
          key={row}
        >
          {items.map((item) => (
            <li className="flex shrink-0" key={item.key}>
              {row === 0 ? item.content : item.copy}
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
