import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { reconcileCoverEntities, type CoverEntityEntry } from '../utils/coverEntities';

/** Состояние меняется только при смене состава; живой текст берём из props. */
export function useCoverEntities<T extends { id: string }>(items: T[]) {
  const committedItems = useRef(items);
  useLayoutEffect(() => { committedItems.current = items; }, [items]);
  const [snapshot, setSnapshot] = useState(() => ({
    ids: items.map(item => item.id),
    entities: items.map((item): CoverEntityEntry<T> => ({
      id: item.id, item, leaving: false, leaveDirection: 'none',
      enterDirection: 'none', added: false,
    })),
  }));

  let structure = snapshot.entities;
  if (snapshot.ids.length !== items.length || items.some((item, index) => item.id !== snapshot.ids[index])) {
    // Уходящая строка получает последний показанный текст, а не снимок
    // момента добавления. Ref обновляется после commit, не во время render.
    const latest = new Map(committedItems.current.map(item => [item.id, item]));
    const previous = snapshot.entities.map(entry => {
      const item = latest.get(entry.id);
      return !entry.leaving && item && item !== entry.item ? { ...entry, item } : entry;
    });
    structure = reconcileCoverEntities(previous, items);
    setSnapshot({ ids: items.map(item => item.id), entities: structure });
  }

  const live = new Map(items.map(item => [item.id, item]));
  const entities = structure.map(entry => {
    const item = live.get(entry.id);
    return !entry.leaving && item && item !== entry.item ? { ...entry, item } : entry;
  });

  const onLeaveEnd = useCallback((id: string) => {
    setSnapshot((previous) => previous.entities.some(entry => entry.id === id && entry.leaving) ? {
      ...previous, entities: previous.entities.filter(entry => entry.id !== id || !entry.leaving),
    } : previous);
  }, []);

  return { entities, onLeaveEnd };
}
