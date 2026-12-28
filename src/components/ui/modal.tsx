"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icons } from "~/components/icons";
import { Button } from "./button";

const EXIT_MS = 200;

interface ModalProps {
  children: React.ReactNode;
  footer: (close: () => void) => React.ReactNode;
  /** While true the window stays open. */
  isBusy?: boolean;
  /** With unsaved input, closing asks first. */
  isDirty?: boolean;
  /** Turns true when the task is finished: the window closes by itself. */
  isDone?: boolean;
  /** Called after the window has closed; the parent then removes it. */
  onClosed: () => void;
  title: string;
  width?: string;
}

/** Native modal window. Opens when rendered; Escape and a click outside close it. */
export function Modal({
  title,
  onClosed,
  isDirty,
  isDone,
  isBusy,
  width,
  children,
  footer,
}: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  const [isAsking, setIsAsking] = useState(false);
  const titleId = useId();
  const askId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) {
      element.showModal();
      // React's autoFocus comes too early, the window is still closed then.
      element.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    }
  }, []);

  useEffect(() => {
    if (isDone) {
      dialog.current?.close();
    }
  }, [isDone]);

  const close = () => dialog.current?.close();
  const requestClose = () => {
    if (isBusy) {
      return;
    }
    if (isDirty) {
      setIsAsking(true);
    } else {
      close();
    }
  };
  const isOutside = (event: React.PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    const { clientX: x, clientY: y } = event;
    return x < box.left || x > box.right || y < box.top || y > box.bottom;
  };

  return (
    <dialog
      aria-labelledby={titleId}
      className="modal"
      onCancel={(event) => {
        // A file picker inside the window sends "cancel" too.
        if (event.target === event.currentTarget) {
          event.preventDefault();
          requestClose();
        }
      }}
      onClose={(event) => {
        if (event.target === event.currentTarget) {
          setTimeout(onClosed, EXIT_MS);
        }
      }}
      onPointerDown={(event) => {
        pressedOutside.current = isOutside(event);
      }}
      onPointerUp={(event) => {
        if (pressedOutside.current && isOutside(event)) {
          requestClose();
        }
      }}
      ref={dialog}
      style={{ "--modal-width": width } as React.CSSProperties}
    >
      <div className="flex max-h-[inherit] flex-col">
        <div className="flex items-center justify-between gap-4 border-b py-3 pr-3 pl-5">
          <h2 className="text-base font-semibold" id={titleId}>
            {title}
          </h2>
          <Button
            aria-label="Close"
            onClick={requestClose}
            size="icon"
            variant="ghost"
          >
            <Icons.X className="size-4.5" />
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">
          {children}
        </div>
        <div className="flex min-h-16 flex-wrap items-center justify-end gap-2 border-t px-5 py-3">
          {isAsking && isDirty ? (
            <>
              <p className="mr-auto text-sm" id={askId}>
                Close without saving?
              </p>
              <Button onClick={close} variant="outline">
                Discard changes
              </Button>
              <Button
                aria-describedby={askId}
                autoFocus
                onClick={() => setIsAsking(false)}
              >
                Keep editing
              </Button>
            </>
          ) : (
            footer(requestClose)
          )}
        </div>
      </div>
    </dialog>
  );
}
