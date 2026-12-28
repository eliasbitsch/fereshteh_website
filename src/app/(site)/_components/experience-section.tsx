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
    <article className="reveal bg-card text-card-fg rounded-xl border p-5 shadow-sm sm:p-6">
      <h3 className="leading-snug font-semibold tracking-tight text-pretty">
        {[title, company].filter(Boolean).join(" · ")}
      </h3>
      <p className="text-muted-fg mt-1.5 text-sm">
        {formatRange(startedAt, endedAt)}
      </p>
      {description ? (
        <p className="mt-4 leading-7 text-pretty whitespace-pre-line">
          {description}
        </p>
      ) : null}
      {skills.length > 0 ? (
        <ul aria-label="Skills" className="mt-5 flex flex-wrap gap-2">
          {skills.map((skill) => (
            <li
              className="bg-primary text-primary-fg rounded-md px-2.5 py-0.5 text-xs font-semibold shadow-sm"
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
