import { createId } from '../utils/id';

/**
 * JSON не содержит UI-id. Сначала резервируем точные совпадения (удаления,
 * вставки, перестановки), затем сохраняем id отредактированных строк по позиции.
 */
export function reconcileItems<T extends { id: string }>(
  incoming: Omit<T, 'id'>[],
  current: T[],
  prefix: string,
): T[] {
  const used = new Set<string>();
  const equal = (left: Omit<T, 'id'>, right: T) =>
    Object.keys(left).every((key) => left[key as keyof typeof left] === right[key as keyof T]);
  const matches = incoming.map((item) => {
    const match = current.find((candidate) => !used.has(candidate.id) && equal(item, candidate));
    if (match) used.add(match.id);
    return match;
  });
  const items = incoming.map((item, index) => {
    if (matches[index]) return matches[index]!;
    const previous = current[index];
    const id = previous && !used.has(previous.id) ? previous.id : createId(prefix);
    used.add(id);
    return { ...item, id } as T;
  });
  return items.length === current.length && items.every((item, index) => item === current[index])
    ? current
    : items;
}
