"use client";

import { useEffect, useRef, useState } from "react";

const hasFiles = (event: DragEvent | React.DragEvent) =>
  event.dataTransfer?.types.includes("Files") ?? false;

/**
 * A file that misses its target would make the browser leave the page and open
 * the file. This prevents it and marks the page while a file is dragged.
 */
export function useFileDragGuard(): void {
  useEffect(() => {
    const root = document.documentElement;
    let idle: ReturnType<typeof setTimeout> | undefined;
    const end = () => {
      clearTimeout(idle);
      delete root.dataset.fileDrag;
    };
    const onDragOver = (event: DragEvent) => {
      if (!hasFiles(event)) {
        return;
      }
      if (!event.defaultPrevented) {
        event.preventDefault();
        if (event.dataTransfer) {
          event.dataTransfer.dropEffect = "none";
        }
      }
      root.dataset.fileDrag = "";
      // Fires all the time while dragging; silence means the file is gone.
      clearTimeout(idle);
      idle = setTimeout(end, 500);
    };
    const onDrop = (event: DragEvent) => {
      if (hasFiles(event)) {
        event.preventDefault();
      }
      end();
    };
    addEventListener("dragover", onDragOver);
    addEventListener("drop", onDrop);
    return () => {
      end();
      removeEventListener("dragover", onDragOver);
      removeEventListener("drop", onDrop);
    };
  }, []);
}

/** Target for dragged files; `isOver` is true while one is above it. */
export function useFileDrop(onFiles: (files: File[]) => void) {
  const [isOver, setIsOver] = useState(false);
  const idle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const leave = () => {
    clearTimeout(idle.current);
    setIsOver(false);
  };
  useEffect(() => () => clearTimeout(idle.current), []);

  return {
    isOver,
    dropProps: {
      onDragOver: (event: React.DragEvent) => {
        if (hasFiles(event)) {
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
          setIsOver(true);
          clearTimeout(idle.current);
          idle.current = setTimeout(leave, 500);
        }
      },
      onDragLeave: (event: React.DragEvent) => {
        const next = event.relatedTarget as Node | null;
        if (!event.currentTarget.contains(next)) {
          leave();
        }
      },
      onDrop: (event: React.DragEvent) => {
        if (hasFiles(event)) {
          event.preventDefault();
          leave();
          onFiles([...event.dataTransfer.files]);
        }
      },
    },
  };
}

export const isPdf = (file: File) =>
  file.type === "application/pdf" || /\.pdf$/iu.test(file.name);

export const isImage = (file: File) =>
  /^image\/(png|jpeg|webp|avif|gif)$/u.test(file.type);
