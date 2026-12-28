import { existsSync, statSync } from "node:fs";
import type { ContentData } from "~/lib/content";
import type { AdminProject } from "~/lib/projects";
import { getContent, getRevision } from "./content";
import { conversionState } from "./conversion";
import { publicDir } from "./paths";
import { pdfFile } from "./project-files";
import type { DeletedProject } from "./projects";
import { getProjects, listDeleted } from "./projects";

export const RESUME_NAME = "cv_Fereshteh_Hosseini.pdf";
export const resumeFile = () => publicDir("documents", RESUME_NAME);

export interface FileInfo {
  bytes: number;
  changedAt: number;
  name: string;
  path: string;
}

export interface AdminState {
  content: ContentData;
  /** Can be brought back until the trash is emptied. */
  deleted: DeletedProject[];
  projects: AdminProject[];
  resume: FileInfo | null;
  revision: string;
}

const getAdminProjects = (): AdminProject[] =>
  getProjects().map((project) => ({
    ...project,
    pdfBytes: statSync(pdfFile(project.key)).size,
    conversion: conversionState(project.key),
  }));

/** What every project route answers with. */
export const getProjectLists = () => ({
  projects: getAdminProjects(),
  deleted: listDeleted(),
});

export function getResume(): FileInfo | null {
  const path = resumeFile();
  if (!existsSync(path)) {
    return null;
  }
  const { size, mtimeMs } = statSync(path);
  return {
    name: RESUME_NAME,
    path: `/documents/${RESUME_NAME}`,
    bytes: size,
    changedAt: Math.round(mtimeMs),
  };
}

export function getAdminState(): AdminState {
  const content = getContent();
  return {
    content,
    revision: getRevision(content),
    ...getProjectLists(),
    resume: getResume(),
  };
}
