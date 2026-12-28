"use client";

import { useRef } from "react";
import { navLinks } from "~/config/site";
import { Icons } from "./icons";
import { Button } from "./ui/button";

const SWIPE_DISTANCE = 60;

/** Menu for small screens: slides in from the right, closes by swiping back. */
export function MobileNav() {
  const dialog = useRef<HTMLDialogElement>(null);
  const start = useRef(0);
  const close = () => dialog.current?.close();

  return (
    <div className="md:hidden">
      <Button
        aria-haspopup="dialog"
        aria-label="Open menu"
        onClick={() => dialog.current?.showModal()}
        size="icon"
        variant="ghost"
      >
        <Icons.Menu className="size-5" />
      </Button>
      <dialog
        aria-label="Menu"
        className="drawer bg-bg text-fg flex-col border-l p-6 shadow-lg open:flex"
        onClick={(e) => e.target === e.currentTarget && close()}
        onTouchEnd={(e) => {
          if (e.changedTouches[0].clientX - start.current > SWIPE_DISTANCE) {
            close();
          }
        }}
        onTouchStart={(e) => {
          start.current = e.touches[0].clientX;
        }}
        ref={dialog}
      >
        <Button
          aria-label="Close menu"
          className="-mt-2 -mr-2 self-end"
          onClick={close}
          size="icon"
          variant="ghost"
        >
          <Icons.X className="size-5" />
        </Button>
        <nav aria-label="Sections" className="mt-2 flex flex-col">
          {navLinks.map(({ id, label }) => (
            <a
              className="focus-visible:text-primary active:text-primary border-b py-4 text-lg outline-hidden"
              href={`#${id}`}
              key={id}
              onClick={close}
            >
              {label}
            </a>
          ))}
        </nav>
      </dialog>
    </div>
  );
}
