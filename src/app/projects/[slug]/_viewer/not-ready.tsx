import Image from "next/image";
import type { Project } from "~/lib/projects";

/** Shown for a new project until its pictures exist; then switches by itself. */
export function NotReady({ project }: { project: Project }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 overflow-auto p-6 text-center">
      {project.coverPath ? (
        <Image
          alt=""
          className="aspect-video w-full max-w-lg rounded-xl border object-cover"
          height={900}
          src={project.coverPath}
          width={1600}
        />
      ) : null}
      <div role="status">
        <p className="font-medium">This project is being prepared</p>
        <p className="text-muted-fg mt-1 text-sm text-balance">
          The page opens by itself in a moment. You can already download the
          PDF.
        </p>
      </div>
    </div>
  );
}
