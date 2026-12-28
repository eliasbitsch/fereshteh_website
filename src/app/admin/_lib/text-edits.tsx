"use client";

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { contentChangesSchema } from "~/lib/content";
import { useAdmin } from "./admin-store";
import { messageOf } from "./api";
import type { FieldPath } from "./fields";
import { fields, readField, writeFields } from "./fields";

interface Edit {
  /** Saved text when the editing began, to notice changes made elsewhere. */
  base: string;
  value: string;
}
type Edits = Partial<Record<FieldPath, Edit>>;

interface TextEdits {
  change: (path: FieldPath, value: string) => void;
  /** Fields somebody changed in another window in the meantime. */
  conflicts: FieldPath[];
  count: number;
  /** Drops all edits; the returned function brings them back. */
  discard: () => () => void;
  errors: Partial<Record<FieldPath, string>>;
  /** Message when the last attempt failed. */
  failure: string | null;
  /** False while the page is still starting; typing would get lost. */
  isReady: boolean;
  isSaving: boolean;
  keepMine: () => void;
  /** Returns the first field that needs attention, if any. */
  save: () => Promise<FieldPath | null>;
  useOther: () => void;
  value: (path: FieldPath) => string;
}

const STORAGE = "admin-text-edits";
const Context = createContext<TextEdits | null>(null);

export function useTextEdits(): TextEdits {
  const edits = use(Context);
  if (!edits) {
    throw new Error("useTextEdits needs the TextEditsProvider");
  }
  return edits;
}

class FieldConflict extends Error {
  readonly paths: FieldPath[];
  constructor(paths: FieldPath[]) {
    super("Some text was changed in another window in the meantime");
    this.paths = paths;
  }
}

const pathsOf = (edits: Edits) => Object.keys(edits) as FieldPath[];

function readStored(): Edits {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE) ?? "{}");
    return Object.fromEntries(
      Object.entries(stored).filter(([path]) => path in fields)
    );
  } catch {
    return {};
  }
}

function store(edits: Edits): void {
  try {
    if (pathsOf(edits).length > 0) {
      localStorage.setItem(STORAGE, JSON.stringify(edits));
    } else {
      localStorage.removeItem(STORAGE);
    }
  } catch {
    // Private mode or full storage: the edits still live in this window.
  }
}

/**
 * Text that is typed but not saved yet. A copy stays in the browser, so a
 * reload, a crash or a lost connection never costs any text.
 */
export function TextEditsProvider({ children }: { children: React.ReactNode }) {
  const { content, changeContent } = useAdmin();
  const [edits, setEdits] = useState<Edits>({});
  const [errors, setErrors] = useState<TextEdits["errors"]>({});
  const [conflicts, setConflicts] = useState<FieldPath[]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isReady, setIsReady] = useState(false);

  const update = useCallback((edit: (old: Edits) => Edits) => {
    setEdits((old) => {
      const next = edit(old);
      store(next);
      return next;
    });
  }, []);

  useEffect(() => {
    setEdits(readStored());
    setIsReady(true);
  }, []);

  const change = useCallback(
    (path: FieldPath, value: string) => {
      const saved = readField(content, path);
      update(({ [path]: old, ...rest }) =>
        value === saved
          ? rest
          : { ...rest, [path]: { value, base: old?.base ?? saved } }
      );
      setErrors(({ [path]: _solved, ...rest }) => rest);
    },
    [content, update]
  );

  const save = useCallback(async () => {
    const sent = edits;
    const paths = pathsOf(sent);
    if (paths.length === 0 || isSaving) {
      return null;
    }
    const values = Object.fromEntries(paths.map((p) => [p, sent[p]?.value]));
    const check = contentChangesSchema.safeParse(writeFields(content, values));
    if (!check.success) {
      const found: TextEdits["errors"] = {};
      for (const issue of check.error.issues) {
        found[issue.path.join(".") as FieldPath] = issue.message;
      }
      setErrors(found);
      setFailure("Please check the marked field");
      return pathsOf(found as Edits)[0];
    }
    setIsSaving(true);
    setFailure(null);
    try {
      await changeContent((latest) => {
        const touched = paths.filter((path) => {
          const now = readField(latest, path);
          return now !== sent[path]?.base && now !== sent[path]?.value;
        });
        if (touched.length > 0) {
          throw new FieldConflict(touched);
        }
        return writeFields(latest, values);
      });
      // What was typed while saving stays an edit.
      update((now) => {
        const rest: Edits = {};
        for (const path of pathsOf(now)) {
          const [edit, old] = [now[path], sent[path]];
          if (edit && edit.value !== old?.value) {
            rest[path] = { value: edit.value, base: old?.value ?? edit.base };
          }
        }
        return rest;
      });
      return null;
    } catch (error) {
      if (error instanceof FieldConflict) {
        setConflicts(error.paths);
      } else {
        setFailure(messageOf(error));
      }
      return null;
    } finally {
      setIsSaving(false);
    }
  }, [changeContent, content, edits, isSaving, update]);

  const keepMine = useCallback(() => {
    update((all) => {
      const next = { ...all };
      for (const path of conflicts) {
        const edit = next[path];
        if (edit) {
          next[path] = { ...edit, base: readField(content, path) };
        }
      }
      return next;
    });
    setConflicts([]);
  }, [conflicts, content, update]);

  const useOther = useCallback(() => {
    update((all) =>
      Object.fromEntries(
        Object.entries(all).filter(
          ([path]) => !conflicts.includes(path as FieldPath)
        )
      )
    );
    setConflicts([]);
  }, [conflicts, update]);

  const discard = useCallback(() => {
    const old = edits;
    update(() => ({}));
    setErrors({});
    setConflicts([]);
    setFailure(null);
    return () => update((now) => ({ ...old, ...now }));
  }, [edits, update]);

  const count = pathsOf(edits).length;
  const state = useMemo<TextEdits>(
    () => ({
      value: (path) => edits[path]?.value ?? readField(content, path),
      change,
      errors,
      count,
      isReady,
      isSaving,
      failure: count > 0 ? failure : null,
      conflicts,
      keepMine,
      useOther,
      save,
      discard,
    }),
    [
      edits,
      content,
      change,
      errors,
      count,
      isReady,
      isSaving,
      failure,
      conflicts,
      keepMine,
      useOther,
      save,
      discard,
    ]
  );
  return <Context value={state}>{children}</Context>;
}
