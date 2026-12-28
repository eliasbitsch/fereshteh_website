"use client";

import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useState } from "react";
import { Toaster } from "sonner";
import { Icons } from "~/components/icons";
import { ThemeSwitcher } from "~/components/theme-switcher";
import { buttonStyles } from "~/components/ui/button";
import { Menu } from "~/components/ui/menu";
import { cx } from "~/lib/cva";
import type { AdminState } from "~/server/admin-state";
import { AdminProvider, useAdmin } from "../_lib/admin-store";
import { api } from "../_lib/api";
import type { FieldPath, View } from "../_lib/fields";
import { fields } from "../_lib/fields";
import { run } from "../_lib/run";
import { TextEditsProvider, useTextEdits } from "../_lib/text-edits";
import { useFileDragGuard } from "../_lib/use-file-drop";
import { useProjectUploads } from "../_lib/use-project-uploads";
import { AboutView } from "./about-view";
import { ExperienceView } from "./experience-view";
import { HomeView } from "./home-view";
import { PasswordDialog } from "./password-dialog";
import { ProjectsView } from "./projects-view";
import { SaveBar } from "./save-bar";
import { SignedOutDialog } from "./signed-out-dialog";
import { StatisticsView } from "./statistics-view";

const views: { id: View; label: string; Icon: typeof Icons.User }[] = [
  { id: "home", label: "Home", Icon: Icons.User },
  { id: "projects", label: "Projects", Icon: Icons.Layers },
  { id: "experience", label: "Experience", Icon: Icons.Briefcase },
  { id: "about", label: "About", Icon: Icons.Info },
  { id: "statistics", label: "Statistics", Icon: Icons.Chart },
];

/** The open page is part of the address, so a reload stays there. */
function useView() {
  const [view, setView] = useState<View>("home");
  useEffect(() => {
    const read = () => {
      const id = location.hash.slice(1);
      setView(views.find((v) => v.id === id)?.id ?? "home");
    };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);
  return view;
}

export function Editor({ initial }: { initial: AdminState }) {
  const { resolvedTheme } = useTheme();
  return (
    <AdminProvider initial={initial}>
      <TextEditsProvider>
        <Workspace />
        <SignedOutDialog />
        <Toaster
          mobileOffset={{ bottom: "7rem" }}
          offset={{ bottom: "6rem" }}
          theme={resolvedTheme === "dark" ? "dark" : "light"}
        />
      </TextEditsProvider>
    </AdminProvider>
  );
}

function Workspace() {
  const view = useView();
  const uploads = useProjectUploads();
  useFileDragGuard();

  const showField = useCallback((path: FieldPath) => {
    location.hash = fields[path].view;
    // The page with the field is rendered after the address has changed.
    setTimeout(() => {
      const field = document.querySelector<HTMLElement>(
        `[data-field="${path}"]`
      );
      field?.focus({ preventScroll: true });
      field?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 50);
  }, []);

  return (
    <>
      <Header />
      <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-5 px-4 pt-4 pb-32 sm:px-6 lg:grid-cols-[11rem_minmax(0,1fr)] lg:pt-8">
        <Navigation current={view} />
        <main
          aria-label={views.find((v) => v.id === view)?.label}
          className="min-w-0"
        >
          {view === "home" ? <HomeView /> : null}
          {view === "projects" ? <ProjectsView uploads={uploads} /> : null}
          {view === "experience" ? <ExperienceView /> : null}
          {view === "about" ? <AboutView /> : null}
          {view === "statistics" ? <StatisticsView /> : null}
        </main>
      </div>
      <SaveBar onShowField={showField} />
    </>
  );
}

function Navigation({ current }: { current: View }) {
  return (
    <nav
      aria-label="Parts of the website"
      className="admin-nav -mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:sticky lg:top-24 lg:mx-0 lg:self-start lg:overflow-visible lg:px-0"
    >
      <ul className="flex justify-between gap-0.5 sm:justify-start sm:gap-1 lg:flex-col">
        {views.map(({ id, label, Icon }) => (
          <li key={id}>
            <a
              aria-current={current === id ? "page" : undefined}
              className={cx(
                "flex h-10 items-center scroll-mx-4 gap-2.5 whitespace-nowrap rounded-md px-2.5 text-sm sm:px-3 outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset",
                current === id
                  ? "bg-card font-medium text-fg shadow-sm"
                  : "text-muted-fg hover:text-fg"
              )}
              href={`#${id}`}
              ref={(element) => {
                if (current === id) {
                  element?.scrollIntoView({
                    block: "nearest",
                    inline: "nearest",
                  });
                }
              }}
            >
              <Icon className="size-4 max-sm:hidden" />
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Header() {
  const router = useRouter();
  const [isPasswordOpen, setIsPasswordOpen] = useState(false);
  const signOut = () =>
    run(
      async () => {
        await api("POST", "/auth/logout");
        router.replace("/admin/login");
      },
      { failure: "Signing out did not work" }
    );
  return (
    <header className="bg-bg sticky top-0 z-40 border-b">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-1 px-4 sm:h-16 sm:gap-2 sm:px-6">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-semibold sm:text-base">
            Edit website
          </h1>
          <SaveStatus />
        </div>
        <a
          aria-label="View website"
          className={cx(
            buttonStyles({ variant: "outline" }),
            "max-sm:size-10 max-sm:border-0 max-sm:px-0 max-sm:shadow-none"
          )}
          href="/"
          rel="noopener"
          target="_blank"
        >
          <span className="max-sm:hidden">View website</span>
          <Icons.ExternalLink className="size-4" />
        </a>
        <ThemeSwitcher />
        <Menu
          items={[
            {
              label: "Change password",
              Icon: Icons.Key,
              onSelect: () => setIsPasswordOpen(true),
            },
            { label: "Sign out", Icon: Icons.LogOut, onSelect: signOut },
          ]}
          label="Account"
          trigger={<Icons.User className="size-4.5" />}
        />
      </div>
      {isPasswordOpen ? (
        <PasswordDialog onClosed={() => setIsPasswordOpen(false)} />
      ) : null}
    </header>
  );
}

function SaveStatus() {
  const { isSaving } = useAdmin();
  const { count } = useTextEdits();
  let text = "All changes are live";
  if (isSaving) {
    text = "Saving…";
  } else if (count > 0) {
    text = `${count} ${count === 1 ? "text" : "texts"} not saved yet`;
  }
  return (
    <p
      className="text-muted-fg truncate text-xs sm:text-[0.8125rem]"
      data-testid="save-status"
      role="status"
    >
      {text}
    </p>
  );
}
