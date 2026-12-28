"use client";

import { useState } from "react";
import { SkillMark } from "~/components/skill-mark";
import { Icons } from "~/components/icons";
import { Button } from "~/components/ui/button";
import { Menu } from "~/components/ui/menu";
import type { Skill } from "~/lib/content";
import { useAdmin } from "../_lib/admin-store";
import { insertAt, sortByIds, withKeys } from "../_lib/lists";
import { run } from "../_lib/run";
import { Panel } from "./panel";
import { SkillDialog } from "./skill-dialog";
import { SortableList } from "./sortable-list";

interface KeyedSkill {
  key: string;
  item: Skill;
}

export function SkillsPanel() {
  const { content, changeContent } = useAdmin();
  const [open, setOpen] = useState<KeyedSkill | "new" | null>(null);
  const skills = withKeys(content.skills);

  const change = (update: (all: KeyedSkill[]) => Skill[]) =>
    changeContent((latest) => ({ skills: update(withKeys(latest.skills)) }));
  const plain = (all: KeyedSkill[]) => all.map(({ item }) => item);

  const reorder = (ids: string[]) =>
    run(() => change((all) => plain(sortByIds(all, ids, (s) => s.key))), {
      failure: "The new order was not saved",
    });

  const remove = ({ key, item }: KeyedSkill) => {
    const index = skills.findIndex((s) => s.key === key);
    run(() => change((all) => plain(all.filter((s) => s.key !== key))), {
      failure: `${item.name} was not deleted`,
      success: `${item.name} was deleted`,
      undo: () =>
        run(() => change((all) => insertAt(plain(all), index, item)), {
          failure: `${item.name} could not be restored`,
        }),
    });
  };

  const items = skills.map((s) => ({ ...s, id: s.key, label: s.key }));
  return (
    <Panel
      action={
        <Button onClick={() => setOpen("new")}>
          <Icons.Plus className="size-4" />
          Add skill
        </Button>
      }
      description="Drag the skills into the order visitors should see. Changes in this list are live right away."
      title="Skills"
    >
      {items.length > 0 ? (
        <SortableList items={items} label="Skills" onReorder={reorder}>
          {(skill, handle, moves) => (
            <div className="flex">
              {handle}
              <div className="flex min-w-0 flex-1 items-center gap-3 py-1.5 pr-1.5">
                <SkillMark className="size-7" skill={skill.item} />
                <p className="min-w-0 flex-1 truncate font-medium text-sm">
                  {skill.item.name}
                </p>
                <Button
                  aria-label={`Edit ${skill.label}`}
                  className="max-sm:hidden"
                  onClick={() => setOpen(skill)}
                  size="sm"
                  variant="outline"
                >
                  Edit
                </Button>
                <Menu
                  items={[
                    {
                      label: "Edit",
                      Icon: Icons.Pencil,
                      onSelect: () => setOpen(skill),
                    },
                    ...moves,
                    {
                      label: "Delete",
                      Icon: Icons.Trash,
                      isDanger: true,
                      onSelect: () => remove(skill),
                    },
                  ]}
                  label={`More actions for ${skill.label}`}
                  trigger={<Icons.Ellipsis className="size-4.5" />}
                />
              </div>
            </div>
          )}
        </SortableList>
      ) : (
        <p className="py-6 text-center text-muted-fg text-sm">
          No skills yet. Add the tools and methods you work with.
        </p>
      )}
      {open ? (
        <SkillDialog
          onClosed={() => setOpen(null)}
          onSave={(saved) =>
            change((all) =>
              open === "new"
                ? [...plain(all), saved]
                : all.map((s) => (s.key === open.key ? saved : s.item))
            )
          }
          skill={open === "new" ? null : open.item}
        />
      ) : null}
    </Panel>
  );
}
