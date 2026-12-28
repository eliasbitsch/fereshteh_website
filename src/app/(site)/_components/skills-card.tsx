import { SkillMark } from "~/components/skill-mark";
import { Marquee } from "~/components/ui/marquee";
import { Tooltip } from "~/components/ui/tooltip";
import type { Skill } from "~/lib/content";

interface SkillsCardProps {
  skills: Skill[];
  title: React.ReactNode;
}

export function SkillsCard({ skills, title }: SkillsCardProps) {
  const items = skills.map((skill, index) => ({
    key: `${skill.name}-${index}`,
    copy: <SkillMark skill={skill} />,
    content: (
      <Tooltip label={skill.name}>
        <SkillLink skill={skill} />
      </Tooltip>
    ),
  }));
  return (
    <div className="flex min-w-0 flex-col gap-2 overflow-hidden rounded-xl border p-5 lg:p-6">
      {title}
      <Marquee items={items} />
    </div>
  );
}

function SkillLink({ skill }: { skill: Skill }) {
  return skill.url ? (
    <a
      aria-label={skill.name}
      className="focus-visible:ring-primary rounded-md outline-hidden focus-visible:ring-2"
      href={skill.url}
      rel="noopener noreferrer"
      target="_blank"
    >
      <SkillMark skill={skill} />
    </a>
  ) : (
    <span aria-label={skill.name} role="img">
      <SkillMark skill={skill} />
    </span>
  );
}
