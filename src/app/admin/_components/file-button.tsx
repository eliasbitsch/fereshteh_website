"use client";

import { useRef } from "react";
import type { ButtonProps } from "~/components/ui/button";
import { Button } from "~/components/ui/button";

interface FileButtonProps extends Omit<ButtonProps, "onClick"> {
  accept: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
}

/** Opens the file picker; the same file can be chosen twice in a row. */
export function FileButton({
  accept,
  multiple,
  onFiles,
  ...props
}: FileButtonProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button {...props} onClick={() => input.current?.click()} />
      <input
        accept={accept}
        aria-hidden="true"
        className="hidden"
        multiple={multiple}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          if (files.length > 0) {
            onFiles(files);
          }
        }}
        ref={input}
        tabIndex={-1}
        type="file"
      />
    </>
  );
}
