"use client";

import type { IconComponent } from "~/components/icons";
import { cx } from "~/lib/cva";
import { useFileDrop } from "../_lib/use-file-drop";
import { FileButton } from "./file-button";

interface DropAreaProps {
  title: string;
  hint: string;
  button: string;
  accept: string;
  multiple?: boolean;
  Icon: IconComponent;
  onFiles: (files: File[]) => void;
  className?: string;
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
      <Icon className="size-6 shrink-0 text-muted-fg" />
      <div className="min-w-0 flex-1 basis-52">
        <p className="font-medium text-sm">
          {isOver ? "Let go to upload" : title}
        </p>
        <p className="mt-0.5 text-[0.8125rem] text-muted-fg leading-snug">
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
