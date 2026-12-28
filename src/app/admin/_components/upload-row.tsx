"use client";

import { Icons } from "~/components/icons";
import { Button } from "~/components/ui/button";
import { formatBytes } from "~/lib/projects";
import type { ProjectUpload } from "../_lib/use-project-uploads";
import { Progress } from "./progress";

interface UploadRowProps {
  upload: ProjectUpload;
  onCancel: () => void;
  onRetry: (target?: string) => void;
}

/** One PDF on its way to the server. */
export function UploadRow({ upload, onCancel, onRetry }: UploadRowProps) {
  const { file, state, progress, error, existing } = upload;
  const percent = Math.round(progress * 100);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border bg-bg p-3">
      <Icons.File className="size-5 shrink-0 text-muted-fg" />
      <div className="min-w-0 flex-1 basis-48">
        <p className="truncate font-medium text-sm">{file.name}</p>
        {state === "failed" ? (
          <p className="mt-0.5 text-[0.8125rem] text-danger" role="alert">
            {error}
          </p>
        ) : (
          <>
            <p className="mt-0.5 mb-2 text-[0.8125rem] text-muted-fg tabular-nums">
              {state === "waiting"
                ? "Waiting"
                : `Uploading ${percent}% of ${formatBytes(file.size)}`}
            </p>
            <Progress label={`Upload of ${file.name}`} value={progress} />
          </>
        )}
      </div>
      {state === "failed" ? (
        <div className="flex gap-2">
          {existing ? (
            <Button onClick={() => onRetry(existing)} size="sm" variant="outline">
              Replace its PDF
            </Button>
          ) : (
            <Button onClick={() => onRetry()} size="sm" variant="outline">
              Try again
            </Button>
          )}
          <Button onClick={onCancel} size="sm" variant="ghost">
            Remove
          </Button>
        </div>
      ) : (
        <Button onClick={onCancel} size="sm" variant="ghost">
          Cancel
        </Button>
      )}
    </li>
  );
}
