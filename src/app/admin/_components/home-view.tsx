"use client";

import Image from "next/image";
import { useState } from "react";
import { toast } from "sonner";
import { Icons } from "~/components/icons";
import { buttonStyles } from "~/components/ui/button";
import type { ContentData } from "~/lib/content";
import { formatBytes } from "~/lib/projects";
import { useAdmin } from "../_lib/admin-store";
import { messageOf, upload } from "../_lib/api";
import { run } from "../_lib/run";
import { isImage, isPdf } from "../_lib/use-file-drop";
import { useUnloadGuard } from "../_lib/use-unload-guard";
import { DropArea } from "./drop-area";
import { TextField } from "./field";
import { Panel } from "./panel";
import { Progress } from "./progress";
import { Switch } from "./switch";

type Toggle = "availableForWork" | "showResumeButton";

export function HomeView() {
  const { content, changeContent } = useAdmin();
  const { hero } = content;
  const toggle = (name: Toggle) => (isOn: boolean) => {
    run(
      () =>
        changeContent((latest) => ({ hero: { ...latest.hero, [name]: isOn } })),
      { failure: "The switch was not saved" }
    );
  };
  return (
    <div className="flex flex-col gap-6">
      <Panel title="Introduction">
        <div className="flex flex-col gap-5">
          <TextField path="hero.name" />
          <TextField isLong path="hero.bio" />
        </div>
      </Panel>
      <Panel title="Portrait">
        <Portrait />
      </Panel>
      <Panel
        description="Switches are live right away."
        title="Availability and resume"
      >
        <div className="flex flex-col gap-5">
          <Switch
            hint="Shows the badge above your name"
            isOn={hero.availableForWork}
            label="Available for work"
            onChange={toggle("availableForWork")}
          />
          <Switch
            hint="Shows the “Get resume” button below your introduction"
            isOn={hero.showResumeButton}
            label="Resume button"
            onChange={toggle("showResumeButton")}
          />
          <Resume />
        </div>
      </Panel>
    </div>
  );
}

/** Upload of a single file with progress and a retry after an error. */
function useSingleUpload<T>(
  path: string,
  onDone: (answer: T) => void,
  messages: { success: string; failure: string }
) {
  const [progress, setProgress] = useState<number | null>(null);
  useUnloadGuard(progress !== null);
  const start = async (file: File) => {
    setProgress(0);
    try {
      onDone(await upload<T>("PUT", path, file, { onProgress: setProgress }));
      toast.success(messages.success);
    } catch (error) {
      toast.error(messages.failure, {
        description: messageOf(error),
        duration: Number.POSITIVE_INFINITY,
        closeButton: true,
        action: { label: "Try again", onClick: () => start(file) },
      });
    } finally {
      setProgress(null);
    }
  };
  return { progress, start };
}

function Portrait() {
  const { content, receiveContent } = useAdmin();
  const { progress, start } = useSingleUpload<{
    content: ContentData;
    revision: string;
  }>(
    "/admin/portrait",
    ({ content: next, revision }) => receiveContent(next, revision),
    {
      success: "Your new portrait is live",
      failure: "The portrait was not saved",
    }
  );
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <Image
        alt="Current portrait"
        className="bg-muted aspect-[294/359] w-24 shrink-0 rounded-full object-cover"
        height={359}
        quality={85}
        sizes="96px"
        src={`/profile-picture/fereshteh_portrait.avif?v=${content.site.profilePictureVersion ?? 1}`}
        width={294}
      />
      <div className="w-full min-w-0 flex-1">
        <DropArea
          accept="image/png,image/jpeg,image/webp,image/avif"
          button="Choose picture"
          hint="PNG, JPG, WebP or AVIF. It is shown in an upright oval."
          Icon={Icons.Image}
          onFiles={([file]) =>
            isImage(file)
              ? start(file)
              : toast.error("Please choose a PNG, JPG, WebP or AVIF picture")
          }
          title="Drop a new portrait here"
        />
        <UploadProgress label="Portrait" value={progress} />
      </div>
    </div>
  );
}

function Resume() {
  const { resume, setResume } = useAdmin();
  const { progress, start } = useSingleUpload<{ resume: typeof resume }>(
    "/admin/resume",
    (answer) => setResume(answer.resume),
    { success: "Your new resume is live", failure: "The resume was not saved" }
  );
  return (
    <div className="flex flex-col gap-3 border-t pt-5">
      {resume ? (
        <div className="flex flex-wrap items-center gap-3">
          <Icons.File className="text-muted-fg size-5 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">Your resume</p>
            <p className="text-muted-fg text-[0.8125rem]">
              PDF, {formatBytes(resume.bytes)}
            </p>
          </div>
          <a
            className={buttonStyles({ variant: "outline" })}
            href={`${resume.path}?v=${resume.changedAt}`}
            rel="noopener"
            target="_blank"
          >
            Open
          </a>
        </div>
      ) : null}
      <DropArea
        accept="application/pdf,.pdf"
        button="Choose PDF"
        hint="PDF, up to 30 MB"
        Icon={Icons.Upload}
        onFiles={([file]) =>
          isPdf(file) ? start(file) : toast.error("Please choose a PDF file")
        }
        title={resume ? "Drop a newer resume here" : "Drop your resume here"}
      />
      <UploadProgress label="Resume" value={progress} />
    </div>
  );
}

function UploadProgress({
  label,
  value,
}: {
  label: string;
  value: number | null;
}) {
  return value === null ? null : (
    <div className="mt-3" role="status">
      <p className="text-muted-fg mb-1.5 text-[0.8125rem] tabular-nums">
        {value < 1 ? `Uploading ${Math.round(value * 100)}%` : "Saving…"}
      </p>
      <Progress
        label={`${label} upload`}
        value={value < 1 ? value : undefined}
      />
    </div>
  );
}
