"use client";

import { useCallback, useEffect, useReducer, useRef } from "react";
import { toast } from "sonner";
import { useAdmin } from "./admin-store";
import { ApiError, isAbort, messageOf, upload } from "./api";
import { isPdf } from "./use-file-drop";
import { useUnloadGuard } from "./use-unload-guard";

export interface ProjectUpload {
  id: number;
  file: File;
  /** Project whose PDF is replaced; null adds a new project. */
  target: string | null;
  state: "waiting" | "uploading" | "failed";
  progress: number;
  error?: string;
  /** Existing project with the same file name. */
  existing?: string;
}

type Action =
  | { type: "add"; uploads: ProjectUpload[] }
  | { type: "update"; id: number; change: Partial<ProjectUpload> }
  | { type: "remove"; id: number };

function reduce(all: ProjectUpload[], action: Action): ProjectUpload[] {
  switch (action.type) {
    case "add":
      return [...all, ...action.uploads];
    case "update":
      return all.map((u) =>
        u.id === action.id ? { ...u, ...action.change } : u
      );
    default:
      return all.filter((u) => u.id !== action.id);
  }
}

let nextId = 1;

/** PDFs on their way to the server, one after another. */
export function useProjectUploads() {
  const { receiveProjects } = useAdmin();
  const [uploads, dispatch] = useReducer(reduce, []);
  const running = useRef<{ id: number; abort: AbortController } | null>(null);
  useUnloadGuard(uploads.some((u) => u.state !== "failed"));

  const add = useCallback((files: File[], target: string | null = null) => {
    const accepted = files.filter(isPdf);
    if (accepted.length < files.length) {
      toast.error("Projects can only be created from PDF files");
    }
    dispatch({
      type: "add",
      uploads: accepted.map((file) => ({
        id: nextId++,
        file,
        target,
        state: "waiting",
        progress: 0,
      })),
    });
  }, []);

  const next = uploads.find((u) => u.state === "waiting");
  const isIdle = !uploads.some((u) => u.state === "uploading");
  useEffect(() => {
    if (!(next && isIdle) || running.current) {
      return;
    }
    const { id, file, target } = next;
    const abort = new AbortController();
    running.current = { id, abort };
    const update = (change: Partial<ProjectUpload>) =>
      dispatch({ type: "update", id, change });
    update({ state: "uploading", progress: 0 });

    const [method, path] =
      target === null
        ? ["POST", `/admin/projects?name=${encodeURIComponent(file.name)}`]
        : ["PUT", `/admin/projects/${encodeURIComponent(target)}/pdf`];
    upload<Parameters<typeof receiveProjects>[0]>(method, path, file, {
      signal: abort.signal,
      onProgress: (progress) => update({ progress }),
    })
      .then((answer) => {
        receiveProjects(answer);
        dispatch({ type: "remove", id });
      })
      .catch((error) => {
        if (isAbort(error)) {
          dispatch({ type: "remove", id });
          return;
        }
        const isTaken = error instanceof ApiError && error.status === 409;
        update({
          state: "failed",
          error: messageOf(error),
          existing: isTaken ? String(error.data.key ?? "") : undefined,
        });
      })
      .finally(() => {
        running.current = null;
      });
  }, [next, isIdle, receiveProjects]);

  const cancel = useCallback((id: number) => {
    if (running.current?.id === id) {
      running.current.abort.abort();
    } else {
      dispatch({ type: "remove", id });
    }
  }, []);

  const retry = useCallback((id: number, target?: string) => {
    const change: Partial<ProjectUpload> = {
      state: "waiting",
      error: undefined,
      existing: undefined,
    };
    dispatch({
      type: "update",
      id,
      change: target === undefined ? change : { ...change, target },
    });
  }, []);

  return { uploads, add, cancel, retry };
}
