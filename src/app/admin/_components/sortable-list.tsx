"use client";

import type { Announcements, DragEndEvent } from "@dnd-kit/core";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useId } from "react";
import { Icons } from "~/components/icons";
import type { MenuItem } from "~/components/ui/menu";
import { cx } from "~/lib/cva";

interface SortableItem {
  id: string;
  label: string;
}

interface SortableListProps<T extends SortableItem> {
  /** `moves` are menu entries for people who cannot or do not want to drag. */
  children: (
    item: T,
    handle: React.ReactNode,
    moves: MenuItem[]
  ) => React.ReactNode;
  items: T[];
  label: string;
  onReorder: (ids: string[]) => void;
}

const instructions = {
  draggable:
    "Press space to pick up the item, the arrow keys to move it, space again to drop it, or escape to cancel.",
};

/** List that is sorted by its handles: mouse, touch or keyboard. */
export function SortableList<T extends SortableItem>({
  label,
  items,
  onReorder,
  children,
}: SortableListProps<T>) {
  const id = useId();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const ids = items.map((item) => item.id);
  const move = (from: number, to: number) =>
    onReorder(arrayMove(ids, from, to));

  const nameOf = (key: string | number) =>
    items.find((item) => item.id === key)?.label ?? "Item";
  const placeOf = (key: string | number) =>
    `position ${ids.indexOf(String(key)) + 1} of ${ids.length}`;
  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      `${nameOf(active.id)} picked up, ${placeOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active.id)} is now at ${placeOf(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over ? `${nameOf(active.id)} dropped at ${placeOf(over.id)}.` : undefined,
    onDragCancel: ({ active }) =>
      `Cancelled. ${nameOf(active.id)} is back at ${placeOf(active.id)}.`,
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && over.id !== active.id) {
      move(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
    }
  };

  return (
    <DndContext
      accessibility={{ announcements, screenReaderInstructions: instructions }}
      collisionDetection={closestCenter}
      id={id}
      onDragEnd={onDragEnd}
      sensors={sensors}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul aria-label={label} className="flex flex-col gap-2">
          {items.map((item, index) => (
            <Row item={item} key={item.id}>
              {(handle) =>
                children(item, handle, [
                  {
                    label: "Move up",
                    Icon: Icons.ArrowUp,
                    isDisabled: index === 0,
                    onSelect: () => move(index, index - 1),
                  },
                  {
                    label: "Move down",
                    Icon: Icons.ArrowDown,
                    isDisabled: index === items.length - 1,
                    onSelect: () => move(index, index + 1),
                  },
                ])
              }
            </Row>
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function Row({
  item,
  children,
}: {
  item: SortableItem;
  children: (handle: React.ReactNode) => React.ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });
  return (
    <li
      className={cx(
        "relative rounded-lg border bg-bg",
        isDragging ? "z-10 shadow-lg" : "shadow-xs"
      )}
      data-sortable={item.label}
      ref={setNodeRef}
      style={{
        transform: transform ? `translateY(${transform.y}px)` : undefined,
        transition,
      }}
    >
      {children(
        <button
          {...attributes}
          {...listeners}
          aria-label={`Move ${item.label}`}
          className={cx(
            "flex w-10 shrink-0 touch-none items-center justify-center self-stretch rounded-l-lg text-muted-fg outline-hidden hover:bg-accent hover:text-fg focus-visible:ring-2 focus-visible:ring-primary",
            isDragging ? "cursor-grabbing" : "cursor-grab"
          )}
          ref={setActivatorNodeRef}
          type="button"
        >
          <Icons.GripVertical className="size-4.5" />
        </button>
      )}
    </li>
  );
}
