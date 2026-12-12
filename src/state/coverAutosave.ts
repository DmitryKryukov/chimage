import type { CoverState } from '../types/cover';

/** У занятого хранилища ждёт только последний текстовый снимок. */
export function createCoverAutosave(write: (state: CoverState) => Promise<void>) {
  let active = 0;
  let latest: CoverState | undefined;
  let queued: CoverState | undefined;

  function flush() {
    if (!queued) return;
    const state = queued;
    queued = undefined;
    active++;
    void write(state).finally(() => {
      active--;
      if (!active) flush();
    });
  }

  function save(state: CoverState, editingText: boolean) {
    if (state === latest) return;
    // В JSON даже одна правка может заменить изображение или шаблон.
    const canWait = editingText && state.type === latest?.type && state.image === latest.image;
    latest = queued = state;
    if (!active || !canWait) flush();
  }

  return { save, flush };
}
