export type CoverEntityDirection = 'up' | 'down' | 'none';

export interface CoverEntityEntry<T> {
  id: string;
  item: T;
  leaving: boolean;
  leaveDirection: CoverEntityDirection;
  enterDirection: CoverEntityDirection;
  added: boolean;
}

export function entityDirection(index: number, count: number): CoverEntityDirection {
  if (count <= 1) return 'none';
  if (index === 0) return 'up';
  if (index === count - 1) return 'down';
  return 'none';
}

/** Уходящие строки остаются перед ближайшим прежним живым соседом. */
export function reconcileCoverEntities<T extends { id: string }>(
  previous: CoverEntityEntry<T>[],
  items: T[],
): CoverEntityEntry<T>[] {
  const liveIds = new Set(items.map(({ id }) => id));
  const oldEntries = new Map(previous.map((entry) => [entry.id, entry]));
  const oldLive = previous.filter((entry) => !entry.leaving);
  const positions = new Map(oldLive.map((entry, index) => [entry.id, index]));
  const before = new Map<string, CoverEntityEntry<T>[]>();
  let pending: CoverEntityEntry<T>[] = [];

  for (const entry of previous) {
    if (liveIds.has(entry.id)) {
      before.set(entry.id, pending);
      pending = [];
    } else {
      pending.push(entry.leaving ? entry : {
        ...entry,
        leaving: true,
        leaveDirection: entityDirection(positions.get(entry.id) ?? 0, oldLive.length),
      });
    }
  }

  return items.flatMap((item, index) => [
    ...(before.get(item.id) ?? []),
    {
      id: item.id,
      item,
      leaving: false,
      leaveDirection: 'none' as const,
      enterDirection: entityDirection(index, items.length),
      added: oldEntries.get(item.id)?.added ?? true,
    },
  ]).concat(pending);
}
