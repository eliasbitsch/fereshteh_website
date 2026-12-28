"use client";

import { useId, useRef } from "react";
import type { IconComponent } from "~/components/icons";
import { cx } from "~/lib/cva";
import { buttonStyles } from "./button";

export interface MenuItem {
  Icon: IconComponent;
  /** For choices: shows which one is active. */
  isCurrent?: boolean;
  isDanger?: boolean;
  isDisabled?: boolean;
  label: string;
  onSelect: () => void;
  trailing?: React.ReactNode;
}

interface MenuProps {
  items: MenuItem[];
  label: string;
  trigger: React.ReactNode;
}

const GAP = 6;

/** Button that opens a list of actions. Arrow keys, Home, End and Escape work. */
export function Menu({ label, trigger, items }: MenuProps) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const entries = () => [
    ...(list.current?.querySelectorAll<HTMLButtonElement>(
      "button:not(:disabled)"
    ) ?? []),
  ];

  /** Below the button, right edges aligned; above it when there is no room. */
  const position = () => {
    const [menu, anchor] = [list.current, button.current];
    if (!(menu && anchor)) {
      return;
    }
    const box = anchor.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = menu;
    const isAbove =
      box.bottom + GAP + height > innerHeight && box.top > height + GAP;
    const left = Math.max(8, Math.min(box.right, innerWidth - 8) - width);
    menu.style.left = `${left}px`;
    menu.style.top = `${isAbove ? box.top - GAP - height : box.bottom + GAP}px`;
    menu.style.transformOrigin = isAbove ? "bottom right" : "top right";
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const all = entries();
    const index = all.indexOf(document.activeElement as HTMLButtonElement);
    const next = {
      ArrowDown: (index + 1) % all.length,
      ArrowUp: (index - 1 + all.length) % all.length,
      Home: 0,
      End: all.length - 1,
    }[event.key];
    if (next !== undefined) {
      event.preventDefault();
      all[next]?.focus();
    } else if (event.key === "Tab") {
      list.current?.hidePopover();
    }
  };

  return (
    <>
      <button
        aria-haspopup="menu"
        aria-label={label}
        className={buttonStyles({ variant: "ghost", size: "icon" })}
        popoverTarget={id}
        ref={button}
        type="button"
      >
        {trigger}
      </button>
      <div
        aria-label={label}
        className="menu"
        id={id}
        onKeyDown={onKeyDown}
        onToggle={(event) => {
          if (event.newState === "open") {
            position();
            addEventListener("scroll", () => list.current?.hidePopover(), {
              once: true,
              passive: true,
            });
            entries()[0]?.focus({ preventScroll: true });
          }
        }}
        popover="auto"
        ref={list}
        role="menu"
      >
        {items.map(({ label: name, Icon, onSelect, ...item }) => (
          // biome-ignore lint/a11y/useAriaPropsSupportedByRole: only set for menuitemradio
          <button
            aria-checked={item.isCurrent}
            className={cx(
              "flex h-10 w-full cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-md px-2.5 text-left text-sm outline-hidden disabled:cursor-default disabled:opacity-40 sm:h-9",
              "hover:bg-accent focus-visible:bg-accent disabled:hover:bg-transparent",
              item.isDanger && "text-danger",
              item.isCurrent && "font-medium"
            )}
            disabled={item.isDisabled}
            key={name}
            onClick={() => {
              list.current?.hidePopover();
              onSelect();
            }}
            role={item.isCurrent === undefined ? "menuitem" : "menuitemradio"}
            tabIndex={-1}
            type="button"
          >
            <Icon className="size-4 shrink-0" />
            {name}
            {item.trailing}
          </button>
        ))}
      </div>
    </>
  );
}
