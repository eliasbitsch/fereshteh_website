"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { navLinks } from "~/config/site";
import { Icons } from "./icons";
import { useActiveSection } from "./use-active-section";

const ids = ["home", ...navLinks.map((link) => link.id)];

/**
 * Section links with one background that slides to the hovered or current link.
 */
export function MainNav() {
  const active = useActiveSection(ids);
  const [hovered, setHovered] = useState<string | null>(null);
  const [box, setBox] = useState<{ left: number; width: number } | null>(null);
  const nav = useRef<HTMLElement>(null);
  const target = hovered ?? active;

  useLayoutEffect(() => {
    const update = () => {
      const link = nav.current?.querySelector<HTMLElement>(
        `[data-id="${target}"]`
      );
      if (link?.offsetWidth) {
        setBox({ left: link.offsetLeft, width: link.offsetWidth });
      }
    };
    update();
    addEventListener("resize", update);
    return () => removeEventListener("resize", update);
  }, [target]);

  return (
    <nav
      aria-label="Sections"
      className="relative -ml-3 flex items-center text-sm"
      onPointerLeave={() => setHovered(null)}
      ref={nav}
    >
      {box ? (
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 -z-10 hidden rounded-full bg-muted transition-[transform,width] duration-200 ease-(--ease-out-strong) motion-reduce:transition-none md:block"
          style={{ transform: `translateX(${box.left}px)`, width: box.width }}
        />
      ) : null}
      <a
        aria-current={active === "home" ? "location" : undefined}
        aria-label="Home"
        className="nav-link"
        data-id="home"
        href="#home"
        onPointerEnter={() => setHovered("home")}
      >
        <Icons.Logo className="size-6 md:size-5" />
      </a>
      {navLinks.map(({ id, label }) => (
        <a
          aria-current={active === id ? "location" : undefined}
          className="nav-link max-md:hidden"
          data-id={id}
          href={`#${id}`}
          key={id}
          onPointerEnter={() => setHovered(id)}
        >
          {label}
        </a>
      ))}
    </nav>
  );
}
