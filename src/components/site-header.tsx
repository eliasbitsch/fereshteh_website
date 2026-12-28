import { MainNav } from "./main-nav";
import { MobileNav } from "./mobile-nav";
import { ThemeSwitcher } from "./theme-switcher";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 w-full border-border/60 border-b bg-bg/90 backdrop-blur-md supports-backdrop-filter:bg-bg/75">
      <a
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:rounded-md focus:bg-bg focus:px-4 focus:py-2 focus:ring-2 focus:ring-primary"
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
