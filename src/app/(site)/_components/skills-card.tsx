import { Marquee } from "~/components/ui/marquee";
import { Tooltip } from "~/components/ui/tooltip";
import { getSkillIcon } from "~/config/skill-icons";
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
      className="rounded-md outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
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

export function SkillMark({ skill }: { skill: Skill }) {
  if (skill.customIcon) {
    return (
      // SVG: nothing to optimize
      <img
        alt=""
        className="size-10 object-contain"
        height={40}
        loading="lazy"
        src={skill.customIcon}
        width={40}
      />
    );
  }
  const Icon = getSkillIcon(skill.icon);
  return Icon ? (
    <Icon className="size-10" />
  ) : (
    <span className="flex size-10 items-center justify-center rounded-md bg-secondary font-medium text-xs">
      {skill.name.slice(0, 2)}
    </span>
  );
}
