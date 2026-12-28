"use client";

import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { Icons } from "./icons";
import { Menu } from "./ui/menu";

const themes = [
  { value: "light", label: "Light", Icon: Icons.Sun },
  { value: "dark", label: "Dark", Icon: Icons.Moon },
  { value: "system", label: "System", Icon: Icons.Laptop },
];

const noop = () => () => undefined;

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  // The server does not know the choice; mark it only in the browser.
  const isClient = useSyncExternalStore(
    noop,
    () => true,
    () => false
  );
  return (
    <Menu
      items={themes.map(({ value, label, Icon }) => {
        const isCurrent = isClient && theme === value;
        return {
          label,
          Icon,
          isCurrent,
          onSelect: () => setTheme(value),
          trailing: isCurrent ? (
            <Icons.Check className="ml-auto size-4" />
          ) : null,
        };
      })}
      label="Change theme"
      trigger={
        <>
          <Icons.Sun className="size-4.5 scale-100 rotate-0 transition-transform duration-200 dark:scale-0 dark:-rotate-90" />
          <Icons.Moon className="absolute size-4.5 scale-0 rotate-90 transition-transform duration-200 dark:scale-100 dark:rotate-0" />
        </>
      }
    />
  );
}
