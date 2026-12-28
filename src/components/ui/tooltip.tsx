"use client";

import { useEffect, useRef, useState } from "react";

interface TooltipProps {
  label: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Small hint above a control on hover and keyboard focus. Sits in the top
 * layer, so it is never cut off. The control needs its own accessible name.
 */
export function Tooltip({ label, children, className }: TooltipProps) {
  const anchor = useRef<HTMLSpanElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const element = bubble.current;
    const target = anchor.current;
    if (!(isOpen && element && target)) {
      return;
    }
    const timer = setTimeout(() => {
      const box = target.getBoundingClientRect();
      element.showPopover?.();
      const { offsetWidth: width, offsetHeight: height } = element;
      const left = box.left + box.width / 2 - width / 2;
      const above = box.top - height - 8;
      element.style.left = `${Math.min(innerWidth - width - 8, Math.max(8, left))}px`;
      element.style.top = `${above > 8 ? above : box.bottom + 8}px`;
      element.dataset.open = "";
    }, 250);
    const close = () => setIsOpen(false);
    addEventListener("scroll", close, { passive: true, once: true });
    return () => {
      clearTimeout(timer);
      removeEventListener("scroll", close);
      delete element.dataset.open;
      if (element.matches(":popover-open")) {
        element.hidePopover();
      }
    };
  }, [isOpen]);

  return (
    <span
      className={className ?? "inline-flex"}
      onBlur={() => setIsOpen(false)}
      onFocus={(e) => setIsOpen(e.target.matches(":focus-visible"))}
      onKeyDown={(e) => e.key === "Escape" && setIsOpen(false)}
      onPointerEnter={(e) => setIsOpen(e.pointerType === "mouse")}
      onPointerLeave={() => setIsOpen(false)}
      ref={anchor}
    >
      {children}
      <span
        aria-hidden="true"
        className="tooltip pointer-events-none fixed m-0 rounded-lg border bg-popover px-3 py-1.5 text-popover-fg text-sm shadow-sm"
        popover="manual"
        ref={bubble}
      >
        {label}
      </span>
    </span>
  );
}
