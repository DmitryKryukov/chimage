import { useCallback, useEffect, useRef, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';

/**
 * Минимальное движение, после которого нажатие становится резиновым
 * смещением холста. Меньше — обычный клик (правка текста, замена картинки).
 */
const DRAG_THRESHOLD_PX = 4;

/** Асимптота резинового хода: дальше холст почти не уезжает. */
const MAX_OFFSET_PX = 64;

/** Начальная податливость: у самого начала холст идёт за указателем вполсилы. */
const FOLLOWS = 0.5;

/** Редактируемые зоны живут своей жизнью: мышью по тексту выделяют текст. */
const EDITABLE_SELECTOR = 'input, textarea, select, [contenteditable]';

function rubberOffset(delta: number): number {
  // Гипербола с асимптотой MAX_OFFSET_PX: как iOS-оверскролл — сначала
  // податливо, дальше сопротивление растёт и холст упирается.
  return (delta * FOLLOWS) / (1 + (Math.abs(delta) * FOLLOWS) / MAX_OFFSET_PX);
}

function rubberDelta(offset: number): number {
  return offset / (FOLLOWS * (1 - Math.min(Math.abs(offset) / MAX_OFFSET_PX, 0.999)));
}

interface ShiftSession {
  pointerId: number;
  startX: number;
  startY: number;
  /** Нажатие перешло порог и уже двигает холст. */
  moved: boolean;
  originX: number;
  originY: number;
}

/**
 * Резиновое смещение холста: его можно чуть-чуть подвинуть указателем —
 * холст идёт с сопротивлением и упирается, а после отпускания возвращается
 * назад пружиной (перелёт через ноль — «резиновая» посадка).
 *
 * Смещение живёт на отдельном слое снаружи обложки (см. CoverViewport),
 * поэтому экспорт PNG его не видит. Драг стартует отовсюду, кроме
 * редактируемых зон; клик не страдает: смещение включается только за
 * порогом движения, а «догоняющий» клик после драга гасится.
 */
export function useRubberOffset() {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const shiftRef = useRef<HTMLDivElement | null>(null);
  const sessionRef = useRef<ShiftSession | null>(null);
  // Клик, который браузер «дошлёт» после завершённого драга, нужно погасить:
  // иначе он сработает поверх решения, принятого на отпускании.
  const suppressClickRef = useRef(false);
  const frameRef = useRef(0);
  const deltaRef = useRef({ x: 0, y: 0 });
  const transformRef = useRef('translate(0px, 0px)');
  const settleTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const clickTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const returningRef = useRef(false);

  const releaseLayer = useCallback(() => {
    if (sessionRef.current?.moved) return;
    clearTimeout(settleTimerRef.current);
    returningRef.current = false;
    shiftRef.current?.style.removeProperty('will-change');
  }, []);

  useEffect(() => {
    const shift = shiftRef.current;
    if (!shift) return;
    const onTransitionEnd = (event: TransitionEvent) => {
      if (event.target === shift && event.propertyName === 'transform') releaseLayer();
    };
    const cancelGesture = () => {
      const session = sessionRef.current;
      if (!session && !returningRef.current) return;
      sessionRef.current = null;
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
      const viewport = viewportRef.current;
      if (session && viewport?.hasPointerCapture(session.pointerId)) {
        viewport.releasePointerCapture(session.pointerId);
      }
      viewport?.removeAttribute('data-drag');
      shift.style.transform = 'translate(0px, 0px)';
      transformRef.current = 'translate(0px, 0px)';
      releaseLayer();
    };
    const onVisibilityChange = () => {
      if (document.hidden) cancelGesture();
    };
    shift.addEventListener('transitionend', onTransitionEnd);
    shift.addEventListener('transitioncancel', onTransitionEnd);
    window.addEventListener('blur', cancelGesture);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      cancelAnimationFrame(frameRef.current);
      clearTimeout(settleTimerRef.current);
      clearTimeout(clickTimerRef.current);
      shift.removeEventListener('transitionend', onTransitionEnd);
      shift.removeEventListener('transitioncancel', onTransitionEnd);
      window.removeEventListener('blur', cancelGesture);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [releaseLayer]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || sessionRef.current) return;
    // Выделение текста и фокус полей важнее холста — такие нажатия не трогаем.
    if (event.target instanceof Element && event.target.closest(EDITABLE_SELECTOR)) return;
    sessionRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      originX: 0,
      originY: 0,
    };
    clearTimeout(settleTimerRef.current);
    // Подготавливаем композитный слой до первого сдвига. В покое не держим
    // дополнительную GPU-поверхность с большой обложкой и её текстурами.
    shiftRef.current?.style.setProperty('will-change', 'transform');
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const session = sessionRef.current;
    const shift = shiftRef.current;
    if (!session || !shift || event.pointerId !== session.pointerId) return;

    const dx = event.clientX - session.startX;
    const dy = event.clientY - session.startY;
    // До порога нажатие остаётся потенциальным кликом: холст не двигаем.
    if (!session.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      if (returningRef.current) {
        // Повторный захват подхватывает фактическую позицию пружины. Иначе
        // отключение transition бросало обложку из середины возврата к нулю.
        const matrix = new DOMMatrixReadOnly(getComputedStyle(shift).transform);
        session.originX = rubberDelta(matrix.m41);
        session.originY = rubberDelta(matrix.m42);
        returningRef.current = false;
      }
      session.moved = true;
      // Захват на вьюпорте: холст слушается даже за границей рабочей зоны.
      viewportRef.current?.setPointerCapture(session.pointerId);
      viewportRef.current?.setAttribute('data-drag', '');
      // Начавшееся выделение не тащим за указателем.
      window.getSelection()?.removeAllRanges();
    }

    deltaRef.current.x = dx + session.originX;
    deltaRef.current.y = dy + session.originY;
    if (!frameRef.current) {
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = 0;
        if (!sessionRef.current?.moved) return;
        const { x, y } = deltaRef.current;
        const transform = `translate(${rubberOffset(x)}px, ${rubberOffset(y)}px)`;
        if (transform === transformRef.current) return;
        transformRef.current = transform;
        shift.style.transform = transform;
      });
    }
  };

  const handlePointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const session = sessionRef.current;
    const shift = shiftRef.current;
    const viewport = viewportRef.current;
    if (!session || !shift || !viewport || event.pointerId !== session.pointerId) return;
    cancelAnimationFrame(frameRef.current);
    frameRef.current = 0;
    sessionRef.current = null;

    if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
    viewport.removeAttribute('data-drag');

    if (!session.moved) {
      if (!returningRef.current) releaseLayer();
      else settleTimerRef.current = setTimeout(releaseLayer, 500);
      return; // обычный клик: его обработает цель
    }

    // Клик-догонялку гасим один раз; если клика не было — флаг снимется сам.
    suppressClickRef.current = true;
    clearTimeout(clickTimerRef.current);
    clickTimerRef.current = setTimeout(() => {
      suppressClickRef.current = false;
    }, 0);

    // Возврат домой: транзишен слоя включается вместе со сбросом смещения —
    // пружина уводит холст назад с перелётом через ноль.
    shift.style.transform = 'translate(0px, 0px)';
    transformRef.current = 'translate(0px, 0px)';
    returningRef.current = true;
    // Если move/up пришли до первого кадра, transitionend может не возникнуть.
    // Запас покрывает CSS-пружину 0.45s и освобождает слой также в этом случае.
    settleTimerRef.current = setTimeout(releaseLayer, 500);
  };

  const handleClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!suppressClickRef.current) return;
    event.preventDefault();
    event.stopPropagation();
  };

  return {
    /** Рабочая зона холста (вьюпорт). */
    viewportRef,
    /** Слой смещения: на нём живут transform и пружина возврата. */
    shiftRef,
    viewportProps: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerEnd,
      onPointerCancel: handlePointerEnd,
      onLostPointerCapture: handlePointerEnd,
      onClickCapture: handleClickCapture,
    },
  };
}
