import type { Experience } from "~/lib/content";
import { formatRange } from "~/lib/date";
import { SectionHeading } from "./section-heading";
import { TracingBeam } from "./tracing-beam";

interface ExperienceSectionProps {
  experiences: Experience[];
  title: string;
}

export function ExperienceSection({
  experiences,
  title,
}: ExperienceSectionProps) {
  return (
    <section
      className="container max-w-6xl scroll-mt-20 sm:scroll-mt-24"
      id="experience"
    >
      <SectionHeading>{title}</SectionHeading>
      <TracingBeam>
        <ol className="flex flex-col gap-4">
          {experiences.map((experience) => (
            <li key={experience.id}>
              <ExperienceCard experience={experience} />
            </li>
          ))}
        </ol>
      </TracingBeam>
    </section>
  );
}

function ExperienceCard({ experience }: { experience: Experience }) {
  const { title, company, startedAt, endedAt, description, skills } =
    experience;
  return (
    <article className="reveal rounded-xl border bg-card p-5 text-card-fg shadow-sm sm:p-6">
      <h3 className="text-pretty font-semibold leading-snug tracking-tight">
        {[title, company].filter(Boolean).join(" · ")}
      </h3>
      <p className="mt-1.5 text-muted-fg text-sm">
        {formatRange(startedAt, endedAt)}
      </p>
      {description ? (
        <p className="mt-4 whitespace-pre-line text-pretty leading-7">
          {description}
        </p>
      ) : null}
      {skills.length > 0 ? (
        <ul aria-label="Skills" className="mt-5 flex flex-wrap gap-2">
          {skills.map((skill) => (
            <li
              className="rounded-md bg-primary px-2.5 py-0.5 font-semibold text-primary-fg text-xs shadow-sm"
              key={skill}
            >
              {skill}
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}
