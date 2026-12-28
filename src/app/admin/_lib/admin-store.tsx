"use client";

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ContentChanges, ContentData } from "~/lib/content";
import type { AdminProject } from "~/lib/projects";
import type { AdminState } from "~/server/admin-state";
import { ApiError, api } from "./api";

type ContentChange = (latest: ContentData) => ContentChanges;
type ProjectChange = (projects: AdminProject[]) => AdminProject[];
type ProjectAnswer = Pick<AdminState, "projects" | "deleted">;

interface AdminStore extends Omit<AdminState, "revision"> {
  isSaving: boolean;
  /** Shown at once, saved right away, taken back if saving fails. */
  changeContent: (change: ContentChange) => Promise<void>;
  changeProjects: (
    request: () => Promise<ProjectAnswer>,
    preview?: ProjectChange
  ) => Promise<void>;
  receiveProjects: (answer: ProjectAnswer) => void;
  setResume: (resume: AdminState["resume"]) => void;
  receiveContent: (content: ContentData, revision: string) => void;
}

const Context = createContext<AdminStore | null>(null);

export function useAdmin(): AdminStore {
  const store = use(Context);
  if (!store) {
    throw new Error("useAdmin needs the AdminProvider");
  }
  return store;
}

const POLL_MS = 1500;
const MAX_TRIES = 3;

export function AdminProvider({
  initial,
  children,
}: {
  initial: AdminState;
  children: React.ReactNode;
}) {
  const [content, setContent] = useState(initial.content);
  const [projects, setProjects] = useState(initial.projects);
  const [deleted, setDeleted] = useState(initial.deleted);
  const [resume, setResume] = useState(initial.resume);
  const [contentPreviews, setContentPreviews] = useState<ContentChange[]>([]);
  const [projectPreviews, setProjectPreviews] = useState<ProjectChange[]>([]);
  const [running, setRunning] = useState(0);

  /** Newest state of the server, also between two renders. */
  const server = useRef({ content, revision: initial.revision });
  /** Changes run one after another, so a fast second one cannot overtake. */
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  /** Counts project answers; an older poll result is ignored. */
  const projectVersion = useRef(0);

  const inOrder = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    setRunning((n) => n + 1);
    const result = queue.current.then(task);
    queue.current = result.catch(() => undefined);
    return result.finally(() => setRunning((n) => n - 1));
  }, []);

  const receiveContent = useCallback((next: ContentData, revision: string) => {
    server.current = { content: next, revision };
    setContent(next);
  }, []);

  const receiveProjects = useCallback((answer: ProjectAnswer) => {
    projectVersion.current += 1;
    setProjects(answer.projects);
    setDeleted(answer.deleted);
  }, []);

  const changeContent = useCallback(
    (change: ContentChange) => {
      const send = async (triesLeft: number): Promise<void> => {
        const { content: latest, revision } = server.current;
        try {
          const saved = await api<Pick<AdminState, "content" | "revision">>(
            "PATCH",
            "/admin/content",
            { revision, changes: change(latest) }
          );
          receiveContent(saved.content, saved.revision);
        } catch (error) {
          const isOutdated = error instanceof ApiError && error.status === 409;
          if (!(isOutdated && triesLeft > 0)) {
            throw error;
          }
          // Changed in another window: apply this change to the newest state.
          const state = await api<AdminState>("GET", "/admin/state");
          receiveContent(state.content, state.revision);
          await send(triesLeft - 1);
        }
      };
      setContentPreviews((all) => [...all, change]);
      return inOrder(() => send(MAX_TRIES)).finally(() =>
        setContentPreviews((all) => all.filter((c) => c !== change))
      );
    },
    [inOrder, receiveContent]
  );

  const changeProjects = useCallback(
    (
      request: () => Promise<ProjectAnswer>,
      preview: ProjectChange = (all) => all
    ) => {
      setProjectPreviews((all) => [...all, preview]);
      return inOrder(async () => receiveProjects(await request())).finally(() =>
        setProjectPreviews((all) => all.filter((p) => p !== preview))
      );
    },
    [inOrder, receiveProjects]
  );

  // -- Progress of running conversions ----------------------------------------
  const isConverting = projects.some(
    ({ conversion: { state } }) => state === "queued" || state === "converting"
  );
  useEffect(() => {
    if (!isConverting) {
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    let isActive = true;
    const poll = async () => {
      const version = projectVersion.current;
      try {
        const answer = await api<ProjectAnswer>("GET", "/admin/projects");
        if (isActive && version === projectVersion.current) {
          receiveProjects(answer);
        }
      } catch {
        // Tried again below; other actions report a lost connection.
      }
      if (isActive) {
        timer = setTimeout(poll, POLL_MS);
      }
    };
    timer = setTimeout(poll, POLL_MS);
    return () => {
      isActive = false;
      clearTimeout(timer);
    };
  }, [isConverting, receiveProjects]);

  const store = useMemo<AdminStore>(
    () => ({
      content: contentPreviews.reduce(
        (all, change) => ({ ...all, ...change(all) }),
        content
      ),
      projects: projectPreviews.reduce((all, change) => change(all), projects),
      deleted,
      resume,
      isSaving: running > 0,
      changeContent,
      changeProjects,
      receiveProjects,
      receiveContent,
      setResume,
    }),
    [
      content,
      contentPreviews,
      projects,
      projectPreviews,
      deleted,
      resume,
      running,
      changeContent,
      changeProjects,
      receiveProjects,
      receiveContent,
    ]
  );
  return <Context value={store}>{children}</Context>;
}
