"use client";

import type { IconComponent } from "~/components/icons";
import { cx } from "~/lib/cva";
import { useFileDrop } from "../_lib/use-file-drop";
import { FileButton } from "./file-button";

interface DropAreaProps {
  accept: string;
  button: string;
  className?: string;
  hint: string;
  Icon: IconComponent;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  title: string;
}

/** Area for dropping files, with a button that does the same. */
export function DropArea({
  title,
  hint,
  button,
  accept,
  multiple,
  Icon,
  onFiles,
  className,
}: DropAreaProps) {
  const { isOver, dropProps } = useFileDrop(onFiles);
  return (
    <div
      {...dropProps}
      className={cx(
        "drop-target flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg border border-input border-dashed p-4",
        className
      )}
      data-over={isOver || undefined}
    >
      <Icon className="text-muted-fg size-6 shrink-0" />
      <div className="min-w-0 flex-1 basis-52">
        <p className="text-sm font-medium [@media(hover:none)]:hidden">
          {isOver ? "Let go to upload" : title}
        </p>
        <p className="text-muted-fg mt-0.5 text-[0.8125rem] leading-snug">
          {hint}
        </p>
      </div>
      <FileButton
        accept={accept}
        multiple={multiple}
        onFiles={onFiles}
        variant="outline"
      >
        {button}
      </FileButton>
    </div>
  );
}
