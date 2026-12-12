import { useEffect, useRef, type PointerEvent } from 'react';
import { scheduleFrame } from '../utils/frameBatch';
import { stepSurface } from '../utils/surfaceMotion';

type SurfaceValues = (x: number, y: number, presence: number) => Record<string, string>;
type Pointer = { target: HTMLDivElement; x: number; y: number };
const REST = { x: 0, y: 0, presence: 0 };
const normalize = (value: number) => Math.max(-1, Math.min(1, value * 2 - 1));

/** Угол, глубина и блик используют одну и ту же сглаженную позицию.
 * Геометрию читаем только при новом вводе, с неподвижной зоны вокруг слоя. */
export function usePointerSurface(values: SurfaceValues, paint?: (x: number, y: number) => void) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const move = useRef<(point: Pointer | null) => void>();

  useEffect(() => {
    const surface = surfaceRef.current;
    if (!surface) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let pointer: Pointer | null = null;
    let current = REST;
    let goal = REST;
    let previousTime = 0;
    let cancel: (() => void) | undefined;
    let applied: Record<string, string> = {};

    const apply = () => {
      const next = values(current.x, current.y, current.presence);
      for (const key in next) {
        if (applied[key] !== next[key]) surface.style.setProperty(key, next[key]);
      }
      applied = next;
    };

    const read = (time: number) => {
      if (pointer) {
        const { target, x, y } = pointer;
        pointer = null;
        const bounds = target.getBoundingClientRect();
        goal = bounds.width && bounds.height ? {
          x: normalize((x - bounds.left) / bounds.width),
          y: normalize((y - bounds.top) / bounds.height),
          presence: 1,
        } : REST;
      }

      const dt = previousTime ? time - previousTime : 1000 / 60;
      current = stepSurface(current, goal, dt);
      return () => {
        cancel = undefined;
        if (surface.hasAttribute('data-hover') !== !!goal.presence) {
          surface.toggleAttribute('data-hover', !!goal.presence);
        }
        apply();
        if (current.presence) paint?.(current.x, current.y);
        if (current !== goal) {
          previousTime = time;
          cancel = scheduleFrame(read);
        } else {
          previousTime = 0;
        }
      };
    };

    move.current = point => {
      if (reducedMotion.matches) return;
      pointer = point;
      if (!point) {
        goal = REST;
        if (current === REST && !cancel) return;
      }
      cancel ??= scheduleFrame(read);
    };

    const reset = () => {
      cancel?.();
      cancel = undefined;
      pointer = null;
      previousTime = 0;
      current = goal = REST;
      surface.removeAttribute('data-hover');
      apply();
    };
    reset();
    const updateMotion = () => { if (reducedMotion.matches) reset(); };
    reducedMotion.addEventListener('change', updateMotion);
    window.addEventListener('blur', reset);
    return () => {
      reducedMotion.removeEventListener('change', updateMotion);
      window.removeEventListener('blur', reset);
      move.current = undefined;
      cancel?.();
    };
  }, [values, paint]);

  const leave = () => move.current?.(null);
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch' || event.buttons) return;
    // Вложенные поверхности получают то же событие через bubbling:
    // наклон карточки добавляется к наклону всего холста.
    // При редактировании текста точка ввода остаётся на месте.
    if (event.currentTarget.contains(document.activeElement) &&
      document.activeElement?.matches('[contenteditable]')) {
      leave();
      return;
    }
    move.current?.({ target: event.currentTarget, x: event.clientX, y: event.clientY });
  };

  return {
    surfaceRef,
    hoverProps: {
      'data-pointer-surface': '',
      onPointerMove,
      onPointerLeave: leave,
      onPointerCancel: leave,
      onPointerDownCapture: (event: PointerEvent<HTMLDivElement>) => {
        if (event.button === 0) leave();
      },
    },
  };
}
