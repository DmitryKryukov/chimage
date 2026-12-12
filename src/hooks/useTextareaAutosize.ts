import { useLayoutEffect, useRef, type RefObject } from 'react';

/** Не измеряем скрытое поле; повторяем замер при раскрытии и смене ширины. */
export function useTextareaAutosize(ref: RefObject<HTMLTextAreaElement>, value: string) {
  const resizeRef = useRef<() => void>();

  useLayoutEffect(() => {
    const input = ref.current;
    // В новых браузерах поле само измеряет текст за один проход разметки.
    if (!input || CSS.supports('field-sizing', 'content')) return;
    let lastWidth = -1;
    let lastValue: string | undefined;

    const resize = () => {
      const width = input.clientWidth;
      if (!width) {
        lastWidth = 0;
        return;
      }
      if (width === lastWidth && input.value === lastValue) return;
      lastWidth = width;
      lastValue = input.value;
      input.style.height = 'auto';
      input.style.height = `${input.scrollHeight}px`;
    };
    const invalidate = () => {
      lastWidth = -1;
      resize();
    };
    resizeRef.current = resize;
    resize();

    // Изменение собственной высоты тоже приходит в observer, но cache выше
    // пропускает его: новых записей и цикла ResizeObserver не возникает.
    const sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(input);
    // Нужен и для быстрого hidden → visible до очередного уведомления о размере.
    const visibilityObserver = new MutationObserver(resize);
    for (let parent = input.parentElement; parent; parent = parent.parentElement) {
      visibilityObserver.observe(parent, { attributes: true, attributeFilter: ['hidden'] });
    }
    document.fonts.addEventListener('loadingdone', invalidate);
    return () => {
      resizeRef.current = undefined;
      sizeObserver.disconnect();
      visibilityObserver.disconnect();
      document.fonts.removeEventListener('loadingdone', invalidate);
    };
  }, [ref]);

  useLayoutEffect(() => { resizeRef.current?.(); }, [value]);
}
