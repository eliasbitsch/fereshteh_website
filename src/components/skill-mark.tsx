import { getSkillIcon } from "~/config/skill-icons";
import type { Skill } from "~/lib/content";
import { cx } from "~/lib/cva";

interface SkillMarkProps {
  className?: string;
  skill: Skill;
}

/** Icon of a skill: own SVG, icon from the list, or the first two letters. */
export function SkillMark({ skill, className = "size-10" }: SkillMarkProps) {
  if (skill.customIcon) {
    return (
      // SVG: nothing to optimize
      <img
        alt=""
        className={cx("object-contain", className)}
        height={40}
        loading="lazy"
        src={skill.customIcon}
        width={40}
      />
    );
  }
  const Icon = getSkillIcon(skill.icon);
  return Icon ? (
    <Icon className={cx("shrink-0", className)} />
  ) : (
    <span
      className={cx(
        "flex shrink-0 items-center justify-center rounded-md bg-secondary font-medium text-xs",
        className
      )}
    >
      {skill.name.slice(0, 2)}
    </span>
  );
}
