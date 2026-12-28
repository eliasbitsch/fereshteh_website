import { MainNav } from "./main-nav";
import { MobileNav } from "./mobile-nav";
import { ThemeSwitcher } from "./theme-switcher";

export function SiteHeader() {
  return (
    <header className="border-border/60 bg-bg/90 supports-backdrop-filter:bg-bg/75 sticky top-0 z-50 w-full border-b backdrop-blur-md">
      <a
        className="focus:bg-bg focus:ring-primary sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:rounded-md focus:px-4 focus:py-2 focus:ring-2"
        href="#projects"
      >
        Skip to projects
      </a>
      <div className="container flex h-14 items-center justify-between sm:h-16">
        <MainNav />
        <div className="flex items-center gap-2">
          <ThemeSwitcher />
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
