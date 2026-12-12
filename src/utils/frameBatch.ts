type FrameWrite = () => void;
type FrameRead = (time: number) => FrameWrite | void;

/** Один кадр для всех поверхностей: сначала геометрия, затем стили. */
export function createFrameBatch(
  request: (callback: FrameRequestCallback) => number = callback => requestAnimationFrame(callback),
  cancel: (id: number) => void = id => cancelAnimationFrame(id),
) {
  const pending = new Set<{ read: FrameRead; cancelled: boolean }>();
  let frame = 0;

  const flush = (time: number) => {
    frame = 0;
    const tasks = Array.from(pending);
    pending.clear();
    const writes: Array<{ task: typeof tasks[number]; write: FrameWrite }> = [];
    const errors: unknown[] = [];
    for (const task of tasks) {
      if (task.cancelled) continue;
      try {
        const write = task.read(time);
        if (write) writes.push({ task, write });
      } catch (error) { errors.push(error); }
    }
    for (const { task, write } of writes) {
      if (task.cancelled) continue;
      try { write(); } catch (error) { errors.push(error); }
    }
    if (errors.length === 1) throw errors[0];
    if (errors.length > 1) throw new AggregateError(errors, 'Не удалось обновить интерактивные поверхности');
  };

  return (read: FrameRead): (() => void) => {
    const task = { read, cancelled: false };
    pending.add(task);
    if (!frame) frame = request(flush);
    return () => {
      task.cancelled = true;
      pending.delete(task);
      if (!pending.size && frame) {
        cancel(frame);
        frame = 0;
      }
    };
  };
}

export const scheduleFrame = createFrameBatch();
