"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Icons } from "~/components/icons";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/ui/modal";
import type { AdminProject } from "~/lib/projects";
import { useAdmin } from "../_lib/admin-store";
import { messageOf, upload } from "../_lib/api";
import type { CropView } from "../_lib/crop";
import {
  cropOf,
  imageStyle,
  moveView,
  startView,
  zoomView,
} from "../_lib/crop";
import { isImage } from "../_lib/use-file-drop";
import { DropArea } from "./drop-area";
import { FormError } from "./form-error";

const ACCEPT = "image/png,image/jpeg,image/webp,image/avif";
const KEY_STEP = 0.03;

interface CoverDialogProps {
  /** Picture that was dropped on the project. */
  initialFile?: File;
  onClosed: () => void;
  project: AdminProject;
}

export function CoverDialog({
  project,
  initialFile,
  onClosed,
}: CoverDialogProps) {
  const { changeProjects } = useAdmin();
  const [file, setFile] = useState(initialFile);
  const [view, setView] = useState<CropView | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [isSaved, setIsSaved] = useState(false);

  const choose = ([picked]: File[]) => {
    if (!isImage(picked)) {
      setError("Please choose a PNG, JPG, WebP or AVIF picture");
      return;
    }
    setError("");
    setView(null);
    setFile(picked);
  };

  const save = async () => {
    if (!(file && view)) {
      return;
    }
    setProgress(0);
    setError("");
    const crop = cropOf(view)
      .map((n) => n.toFixed(5))
      .join(",");
    const path = `/admin/projects/${encodeURIComponent(project.key)}/cover?crop=${crop}`;
    try {
      await changeProjects(() =>
        upload("PUT", path, file, { onProgress: setProgress })
      );
      setIsSaved(true);
      toast.success(`New cover picture for ${project.title}`);
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setProgress(null);
    }
  };

  const isBusy = progress !== null;
  return (
    <Modal
      footer={(close) => (
        <>
          <Button onClick={close} variant="ghost">
            Cancel
          </Button>
          <Button disabled={!(file && view) || isBusy} onClick={save}>
            {isBusy ? `Saving ${Math.round(progress * 100)}%` : "Use picture"}
          </Button>
        </>
      )}
      isBusy={isBusy}
      isDirty={Boolean(file) && !isSaved}
      isDone={isSaved}
      onClosed={onClosed}
      title={`Cover picture of ${project.title}`}
    >
      <div className="flex flex-col gap-4">
        {file ? (
          <Cropper
            file={file}
            onChange={setView}
            onUnreadable={() => {
              setFile(undefined);
              setError("This picture could not be opened");
            }}
            view={view}
          />
        ) : (
          <div className="bg-muted aspect-video overflow-hidden rounded-lg">
            {project.coverPath ? (
              <img
                alt={`Current cover of ${project.title}`}
                className="size-full object-cover"
                src={project.coverPath}
              />
            ) : null}
          </div>
        )}
        <DropArea
          accept={ACCEPT}
          button="Choose picture"
          hint="PNG, JPG, WebP or AVIF, at least 1600 × 900 pixels looks best"
          Icon={Icons.Image}
          onFiles={choose}
          title={file ? "Drop another picture here" : "Drop a picture here"}
        />
        <FormError>{error}</FormError>
      </div>
    </Modal>
  );
}

interface CropperProps {
  file: File;
  onChange: (view: CropView) => void;
  onUnreadable: () => void;
  view: CropView | null;
}

/** The frame is what visitors see; the picture moves behind it. */
function Cropper({ file, view, onChange, onUnreadable }: CropperProps) {
  const [url, setUrl] = useState<string>();
  const last = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    const step = {
      ArrowLeft: [KEY_STEP, 0],
      ArrowRight: [-KEY_STEP, 0],
      ArrowUp: [0, KEY_STEP],
      ArrowDown: [0, -KEY_STEP],
    }[event.key];
    if (step && view) {
      event.preventDefault();
      onChange(moveView(view, step[0], step[1]));
    }
  };

  return (
    <div>
      <div
        aria-label="Visible part of the picture. Drag it or use the arrow keys."
        className="bg-muted ring-offset-popover focus-visible:ring-primary relative aspect-video cursor-grab touch-none overflow-hidden rounded-lg ring-offset-2 outline-hidden focus-visible:ring-2 active:cursor-grabbing"
        onKeyDown={onKeyDown}
        onLostPointerCapture={() => {
          last.current = null;
        }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          last.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerMove={(event) => {
          if (last.current && view) {
            const { width, height } =
              event.currentTarget.getBoundingClientRect();
            const x = (event.clientX - last.current.x) / width;
            const y = (event.clientY - last.current.y) / height;
            last.current = { x: event.clientX, y: event.clientY };
            onChange(moveView(view, x, y));
          }
        }}
        role="group"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: moved with the arrow keys
        tabIndex={0}
      >
        {url ? (
          <img
            alt=""
            className="absolute max-w-none select-none"
            draggable={false}
            onError={onUnreadable}
            onLoad={({ currentTarget: img }) =>
              onChange(startView(img.naturalWidth / img.naturalHeight))
            }
            src={url}
            style={view ? imageStyle(view) : { opacity: 0 }}
          />
        ) : null}
      </div>
      <label className="mt-3 flex items-center gap-3 text-sm">
        <span className="font-medium">Zoom</span>
        <input
          className="accent-primary h-8 flex-1"
          disabled={!view}
          max={4}
          min={1}
          onChange={(event) =>
            view && onChange(zoomView(view, Number(event.target.value)))
          }
          step={0.01}
          type="range"
          value={view?.zoom ?? 1}
        />
      </label>
    </div>
  );
}
