"use client";

import { useState } from "react";
import { Icons } from "~/components/icons";
import { Button } from "~/components/ui/button";
import { Menu } from "~/components/ui/menu";
import type { Experience } from "~/lib/content";
import { formatRange } from "~/lib/date";
import { useAdmin } from "../_lib/admin-store";
import { insertAt, sortByIds } from "../_lib/lists";
import { run } from "../_lib/run";
import { ExperienceDialog } from "./experience-dialog";
import { TextField } from "./field";
import { Panel } from "./panel";
import { SortableList } from "./sortable-list";

export function ExperienceView() {
  const { content, changeContent } = useAdmin();
  const [open, setOpen] = useState<Experience | "new" | null>(null);
  const { experiences } = content;

  const change = (update: (all: Experience[]) => Experience[]) =>
    changeContent((latest) => ({ experiences: update(latest.experiences) }));

  const reorder = (ids: string[]) =>
    run(() => change((all) => sortByIds(all, ids, (e) => e.id)), {
      failure: "The new order was not saved",
    });

  const remove = (experience: Experience) => {
    const index = experiences.findIndex((e) => e.id === experience.id);
    run(() => change((all) => all.filter((e) => e.id !== experience.id)), {
      failure: `${experience.title} was not deleted`,
      success: `${experience.title} was deleted`,
      undo: () =>
        run(() => change((all) => insertAt(all, index, experience)), {
          failure: `${experience.title} could not be restored`,
        }),
    });
  };

  const items = experiences.map((e) => ({ ...e, label: e.title }));
  return (
    <div className="flex flex-col gap-6">
      <Panel
        action={
          <Button onClick={() => setOpen("new")}>
            <Icons.Plus className="size-4" />
            Add experience
          </Button>
        }
        description="Drag the entries into the order visitors should see. Changes in this list are live right away."
        title="Experience"
      >
        {items.length > 0 ? (
          <SortableList items={items} label="Experience" onReorder={reorder}>
            {(item, handle, moves) => (
              <div className="flex">
                {handle}
                <div className="flex min-w-0 flex-1 items-center gap-3 py-3 pr-1.5">
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 font-medium text-sm">
                      {item.title}
                    </p>
                    <p className="truncate text-[0.8125rem] text-muted-fg">
                      {item.company}
                    </p>
                    <p className="text-[0.8125rem] text-muted-fg">
                      {formatRange(item.startedAt, item.endedAt)}
                    </p>
                  </div>
                  <Button
                    aria-label={`Edit ${item.title}`}
                    className="max-sm:hidden"
                    onClick={() => setOpen(item)}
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
                        onSelect: () => setOpen(item),
                      },
                      ...moves,
                      {
                        label: "Delete",
                        Icon: Icons.Trash,
                        isDanger: true,
                        onSelect: () => remove(item),
                      },
                    ]}
                    label={`More actions for ${item.title}`}
                    trigger={<Icons.Ellipsis className="size-4.5" />}
                  />
                </div>
              </div>
            )}
          </SortableList>
        ) : (
          <p className="py-6 text-center text-muted-fg text-sm">
            No entries yet. The section is hidden on the website until you add
            the first one.
          </p>
        )}
      </Panel>
      <Panel title="Section heading">
        <TextField path="sections.experienceTitle" />
      </Panel>
      {open ? (
        <ExperienceDialog
          experience={open === "new" ? null : open}
          onClosed={() => setOpen(null)}
          onSave={(saved) =>
            change((all) =>
              all.some((e) => e.id === saved.id)
                ? all.map((e) => (e.id === saved.id ? { ...e, ...saved } : e))
                : [saved, ...all]
            )
          }
        />
      ) : null}
    </div>
  );
}
