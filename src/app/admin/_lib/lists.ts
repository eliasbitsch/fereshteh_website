/** Sorts by the given ids; entries added elsewhere meanwhile go to the end. */
export function sortByIds<T>(
  items: T[],
  ids: string[],
  idOf: (item: T, index: number) => string
): T[] {
  const rank = new Map(ids.map((id, index) => [id, index]));
  return items
    .map((item, index) => ({
      item,
      rank: rank.get(idOf(item, index)) ?? ids.length,
    }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ item }) => item);
}

export const insertAt = <T>(items: T[], index: number, item: T): T[] => [
  ...items.slice(0, index),
  item,
  ...items.slice(index),
];

/**
 * Skills are stored without ids. The name identifies them, with a number for
 * the second skill of the same name.
 */
export function withKeys<T extends { name: string }>(
  items: T[]
): { key: string; item: T }[] {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const count = (seen.get(item.name) ?? 0) + 1;
    seen.set(item.name, count);
    return { key: count > 1 ? `${item.name} (${count})` : item.name, item };
  });
}
