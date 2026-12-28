"use client";

import { useTheme } from "next-themes";
import { useRef, useSyncExternalStore } from "react";
import { cx } from "~/lib/cva";
import { Icons } from "./icons";
import { buttonStyles } from "./ui/button";

const themes = [
  { value: "light", label: "Light", Icon: Icons.Sun },
  { value: "dark", label: "Dark", Icon: Icons.Moon },
  { value: "system", label: "System", Icon: Icons.Laptop },
];

const noop = () => () => undefined;

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  const menu = useRef<HTMLDivElement>(null);
  // The server does not know the choice; mark it only in the browser.
  const isClient = useSyncExternalStore(
    noop,
    () => true,
    () => false
  );

  return (
    <div className="relative">
      <button
        aria-label="Change theme"
        className={buttonStyles({ variant: "ghost", size: "icon" })}
        popoverTarget="theme-menu"
        type="button"
      >
        <Icons.Sun className="size-4.5 rotate-0 scale-100 transition-transform duration-200 dark:-rotate-90 dark:scale-0" />
        <Icons.Moon className="absolute size-4.5 rotate-90 scale-0 transition-transform duration-200 dark:rotate-0 dark:scale-100" />
      </button>
      <div className="menu" id="theme-menu" popover="auto" ref={menu}>
        {themes.map(({ value, label, Icon }) => {
          const isCurrent = isClient && theme === value;
          return (
            <button
              aria-pressed={isCurrent}
              className={cx(
                "flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-sm px-2.5 text-sm outline-hidden hover:bg-accent focus-visible:bg-accent sm:h-9",
                isCurrent && "font-medium"
              )}
              key={value}
              onClick={() => {
                setTheme(value);
                menu.current?.hidePopover();
              }}
              type="button"
            >
              <Icon className="size-4" />
              {label}
              {isCurrent ? <Icons.Check className="ml-auto size-4" /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
