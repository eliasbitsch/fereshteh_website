export type IconProps = React.ComponentProps<"svg">;
export type IconComponent = (props: IconProps) => React.ReactElement;

/** Line icon on a 24 px grid. Decorative by default: the control carries the label. */
function line(children: React.ReactNode): IconComponent {
  return function LineIcon(props) {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        height={24}
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        viewBox="0 0 24 24"
        width={24}
        {...props}
      >
        {children}
      </svg>
    );
  };
}

export const Icons = {
  Laptop: line(
    <>
      <path d="M20 16V7a2 2 0 00-2-2H6a2 2 0 00-2 2v9m16 0H4m16 0l1.28 2.55a1 1 0 01-.9 1.45H3.62a1 1 0 01-.9-1.45L4 16" />
    </>
  ),
  LinkedIn: line(
    <>
      <path d="M16 8a6 6 0 016 6v7h-4v-7a2 2 0 00-2-2 2 2 0 00-2 2v7h-4v-7a6 6 0 016-6z" />
      <path d="M2 9H6V21H2z" />
      <circle cx={4} cy={4} r={2} />
    </>
  ),
  Mail: line(
    <>
      <rect height="16" rx="2" width="20" x="2" y="4" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 01-2.06 0L2 7" />
    </>
  ),
  Sun: line(
    <>
      <circle cx={12} cy={12} r={4} />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </>
  ),
  Moon: line(
    <>
      <path d="M12 3a6 6 0 009 9 9 9 0 11-9-9z" />
    </>
  ),
  Download: line(
    <>
      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
      <g className="transform-gpu transition-transform ease-in-out group-hover:translate-y-0.5">
        <path d="M7 10L12 15 17 10" />
        <path d="M12 15L12 3" />
      </g>
    </>
  ),
  ChevronLeft: line(
    <>
      <path d="M15 18l-6-6 6-6" />
    </>
  ),
  ChevronRight: line(
    <>
      <path d="M9 18l6-6-6-6" />
    </>
  ),
  ArrowUp: line(
    <>
      <path d="M5 12l7-7 7 7M12 19V5" />
    </>
  ),
  ArrowDown: line(
    <>
      <path d="M12 5v14M19 12l-7 7-7-7" />
    </>
  ),
  Minus: line(
    <>
      <path d="M5 12h14" />
    </>
  ),
  Plus: line(
    <>
      <path d="M12 5v14M5 12h14" />
    </>
  ),
  Maximize: line(
    <>
      <path d="M8 3H5a2 2 0 00-2 2v3M21 8V5a2 2 0 00-2-2h-3M3 16v3a2 2 0 002 2h3M16 21h3a2 2 0 002-2v-3" />
    </>
  ),
  Link: line(
    <>
      <path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71" />
    </>
  ),
  MapPin: line(
    <>
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0116 0z" />
      <circle cx={12} cy={10} r={3} />
    </>
  ),
  Zap: line(
    <>
      <path d="M4 14a1 1 0 01-.78-1.63l9.9-10.2a.5.5 0 01.86.46l-1.92 6.02A1 1 0 0013 10h7a1 1 0 01.78 1.63l-9.9 10.2a.5.5 0 01-.86-.46l1.92-6.02A1 1 0 0011 14z" />
    </>
  ),
  EyeOff: line(
    <>
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
      <line x1={2} x2={22} y1={2} y2={22} />
    </>
  ),
  LogOut: line(
    <>
      <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
      <path d="M16 17L21 12 16 7" />
      <path d="M21 12L9 12" />
    </>
  ),
  Key: line(
    <>
      <circle cx="7.5" cy="15.5" r="4.5" />
      <path d="M10.7 12.3L21 2M16 7l3 3" />
    </>
  ),
  GripVertical: line(
    <>
      <circle cx="9" cy="12" r="1" />
      <circle cx="9" cy="5" r="1" />
      <circle cx="9" cy="19" r="1" />
      <circle cx="15" cy="12" r="1" />
      <circle cx="15" cy="5" r="1" />
      <circle cx="15" cy="19" r="1" />
    </>
  ),
  Trash: line(
    <>
      <path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
    </>
  ),
  Pencil: line(
    <>
      <path d="M17 3a2.85 2.83 0 114 4L7.5 20.5 2 22l1.5-5.5zM15 5l4 4" />
    </>
  ),
  Upload: line(
    <>
      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" x2="12" y1="3" y2="15" />
    </>
  ),
  Image: line(
    <>
      <rect height="18" rx="2" ry="2" width="18" x="3" y="3" />
      <circle cx="9" cy="9" r="2" />
      <path d="M21 15l-3.086-3.086a2 2 0 00-2.828 0L6 21" />
    </>
  ),
  File: line(
    <>
      <path d="M15 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V7z" />
      <path d="M14 2v4a2 2 0 002 2h4" />
    </>
  ),
  Eye: line(
    <>
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  Menu: line(
    <>
      <path d="M4 8h16M4 16h16" />
    </>
  ),
  X: line(
    <>
      <path d="M18 6L6 18M6 6l12 12" />
    </>
  ),
  Check: line(
    <>
      <path d="M20 6L9 17l-5-5" />
    </>
  ),
  ExternalLink: line(
    <>
      <path d="M15 3h6v6M10 14L21 3M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6" />
    </>
  ),
  Search: line(
    <>
      <circle cx={11} cy={11} r={8} />
      <path d="M21 21l-4.3-4.3" />
    </>
  ),
  Ellipsis: line(
    <>
      <circle cx={12} cy={12} r={1} />
      <circle cx={19} cy={12} r={1} />
      <circle cx={5} cy={12} r={1} />
    </>
  ),
  RotateCcw: line(
    <>
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
    </>
  ),
  Alert: line(
    <>
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
      <circle cx="12" cy="12" r="10" strokeOpacity="1" />
    </>
  ),
  User: line(
    <>
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </>
  ),
  Briefcase: line(
    <>
      <rect height="14" rx="2" width="20" x="2" y="7" />
      <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
    </>
  ),
  Layers: line(
    <>
      <rect height="7" rx="1" width="7" x="3" y="3" />
      <rect height="7" rx="1" width="7" x="14" y="3" />
      <rect height="7" rx="1" width="7" x="14" y="14" />
      <rect height="7" rx="1" width="7" x="3" y="14" />
    </>
  ),
  Chart: line(
    <>
      <path d="M3 3v18h18" />
      <path d="M8 17v-5" />
      <path d="M13 17V8" />
      <path d="M18 17v-3" />
    </>
  ),
  Info: line(
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </>
  ),
  Spinner: line(
    <>
      <path d="M21 12a9 9 0 1 1-6.22-8.56" />
    </>
  ),
  Logo: (props) => (
    <svg
      aria-hidden="true"
      height={32}
      viewBox="0 0 32 32"
      width={32}
      {...props}
    >
      <path
        d="M13.2 23.5H9.5V6h11.6v3.1h-7.9v4.1h7.1v3.1h-7.1v7.2z"
        fill="currentColor"
      />
    </svg>
  ),
} satisfies Record<string, IconComponent>;
