import {
  useEffect,
  useLayoutEffect,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { radioNavigation } from '../utils/radioNavigation';

/**
 * Минимальное движение, после которого нажатие становится драгом панели.
 * Меньше — обычный клик по сегменту; больше — перетаскивание к соседнему.
 */
const DRAG_THRESHOLD_PX = 3;

/** Достаточно для ощущения пружины без обрезки подписей. */
const SQUASH_MAX = 0.14;

/**
 * Длительность смены высоты — в синхроне с пролётом панели
 * ($duration-leave в _variables.scss: 0.3s).
 */
const HEIGHT_MS = 300;

/** Не всё в холсте можно тащить: текстовые поля продолжают выделяться. */
const EDITABLE_SELECTOR = 'input, textarea, select, [contenteditable]';

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Ландшафт высоты панели при драге: полная высота ровно на сегментах,
 * минимальная — ровно между ними. То есть при плавном тяге по тройному
 * контролу: максимум → минимум → максимум → минимум → максимум.
 */
const landscapeSquash = (position: number) => 1 - SQUASH_MAX * Math.sin(Math.PI * position) ** 2;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

interface UseSegmentedThumbOptions {
  /** Активный сегмент (индекс с нуля). */
  index: number;
  /** Всего сегментов в треке. */
  count: number;
  /** Коммит выбранного сегмента: и после клика, и после драга. */
  onIndexChange: (index: number) => void;
}

interface DragSession {
  pointerId: number;
  /** Точка, в которой нажатие стало драгом (порог уже пройден). */
  startX: number;
  /** Шаг слайда панели: её ширина + зазор сегментов. */
  step: number;
  /** Индекс, с которого начался драг. */
  index: number;
  /** Последняя применённая дельта — по ней выбираем сегмент на отпускании. */
  delta: number;
  /** Нажатие перешло порог и уже двигает панель. */
  moved: boolean;
}

/**
 * Пружинящая панель активного сегмента сегментированного контрола.
 *
 * Хук ведёт три оси движения (стили — в mixin'е `segmented-thumb`):
 *  - `--seg-index` / `--seg-count` — позиция и геометрия; хук пишет их
 *    единолично (клики, драги, внешние изменения стейта). Позиция едет
 *    без перелётов; «резиновая» только высота панели;
 *  - `--thumb-drag` — смещение драга в пикселях поверх индекса;
 *  - `--thumb-squash` — высота панели (множитель по вертикали): волна
 *    по синусоиде при переключении, ландшафт «сегмент-межа» при драге
 *    и плавный возврат после отпускания. Обратная величина этого же
 *    значения компенсирует масштаб клона подписей — текст не сжимается.
 *
 * Драг стартует только с самой панели: нажатие вне её остаётся обычным
 * кликом по сегменту и обрабатывается `select` в onClick кнопки.
 */
export function useSegmentedThumb({ index, count, onIndexChange }: UseSegmentedThumbOptions) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLSpanElement | null>(null);
  const dragRef = useRef<DragSession | null>(null);
  // Клик, который браузер «дошлёт» после завершённого драга, нужно погасить:
  // иначе он переключит сегмент поверх решения, принятого на отпускании.
  const suppressClickRef = useRef(false);
  // Таймер высоты: одна rAF-петля на все режимы (волна, возврат).
  const heightFrameRef = useRef(0);
  const squashRef = useRef(1);

  // Единственный источник позиции: и при клике, и при внешнем обновлении
  // стейта панель приезжает на --seg-index эффектом — переходы не дублируются.
  useLayoutEffect(() => {
    const thumb = thumbRef.current;
    if (!thumb) return;
    thumb.style.setProperty('--seg-index', String(index));
    thumb.style.setProperty('--seg-count', String(count));
  }, [index, count]);

  useEffect(() => () => cancelAnimationFrame(heightFrameRef.current), []);

  const setSquash = (value: number) => {
    squashRef.current = value;
    thumbRef.current?.style.setProperty('--thumb-squash', value.toFixed(4));
  };

  const stopHeight = () => {
    cancelAnimationFrame(heightFrameRef.current);
    heightFrameRef.current = 0;
  };

  /**
   * Единый таймер высоты: форма кривой приезжает формулой `shape(t)`,
   * t идёт от 0 до 1. Прерывается на середине: запуск поверх не дёргает.
   */
  const animateSquash = (shape: (t: number) => number) => {
    stopHeight();
    if (prefersReducedMotion()) {
      setSquash(shape(1));
      return;
    }
    const start = performance.now();
    const frame = (now: number) => {
      // Метка кадра rAF бывает чуть раньше start — зажимаем t и снизу.
      const t = clamp((now - start) / HEIGHT_MS, 0, 1);
      setSquash(shape(t));
      heightFrameRef.current = t < 1 ? requestAnimationFrame(frame) : 0;
    };
    heightFrameRef.current = requestAnimationFrame(frame);
  };

  // Клик по сегменту (или Enter на нём): высота играет волну — синусоида
  // вниз и назад на весь пролёт панели.
  const select = (next: number) => {
    if (dragRef.current || next === index) return;
    // Повторное нажатие продолжает волну от текущей высоты.
    const phase = Math.asin(Math.min(1, (1 - squashRef.current) / SQUASH_MAX));
    animateSquash((t) => 1 - SQUASH_MAX * Math.sin(phase + (Math.PI - phase) * t));
    onIndexChange(next);
  };

  const setDragAttr = (on: boolean) => {
    for (const element of [thumbRef.current, trackRef.current]) {
      if (!element) continue;
      if (on) element.setAttribute('data-drag', '');
      else element.removeAttribute('data-drag');
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || dragRef.current) return;
    // Не всё в холсте можно тащить: текстовые поля продолжают выделяться.
    const target = event.target;
    if (target instanceof Element && target.closest(EDITABLE_SELECTOR)) return;
    const thumb = thumbRef.current;
    const track = trackRef.current;
    if (!thumb || !track) return;

    // Драг стартует только с самой панели (её прямоугольник совпадает
    // с активным сегментом) — остальное остаётся кликами по сегментам.
    const rect = thumb.getBoundingClientRect();
    const onPad =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;
    if (!onPad) return;

    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const step = thumb.offsetWidth + gap;
    if (step <= 0) return;

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      step,
      index,
      delta: 0,
      moved: false,
    };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const thumb = thumbRef.current;
    if (!drag || !thumb || event.pointerId !== drag.pointerId) return;

    const totalDelta = event.clientX - drag.startX;
    // До порога нажатие остаётся потенциальным кликом: панель не трогаем.
    if (!drag.moved) {
      if (Math.abs(totalDelta) < DRAG_THRESHOLD_PX) return;
      drag.moved = true;
      // Захват на треке: панель слушается даже за границей контрола.
      trackRef.current?.setPointerCapture(drag.pointerId);
      stopHeight(); // высоту теперь считает ландшафт драга
      setDragAttr(true);
    }

    // Панель не выходит за трек: у краёв дельта зажимается.
    const delta = clamp(totalDelta, -drag.index * drag.step, (count - 1 - drag.index) * drag.step);
    drag.delta = delta;

    thumb.style.setProperty('--thumb-drag', `${delta}px`);
    // Высота — ландшафт «сегмент-межа»: максимум на сегментах, минимум
    // ровно между ними, синусоида между этими точками.
    setSquash(landscapeSquash(drag.index + delta / drag.step));
  };

  const handlePointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const thumb = thumbRef.current;
    const viewport = trackRef.current;
    if (!drag || !thumb || !viewport || event.pointerId !== drag.pointerId) return;
    dragRef.current = null;

    if (viewport.hasPointerCapture(drag.pointerId)) viewport.releasePointerCapture(drag.pointerId);
    setDragAttr(false);
    thumb.style.removeProperty('--thumb-drag');

    if (!drag.moved) return; // обычный клик: его обработает onClick сегмента

    // Клик-догонялку гасим один раз; если клика не было — флаг снимется сам.
    suppressClickRef.current = true;
    setTimeout(() => {
      suppressClickRef.current = false;
    }, 0);

    // Приземление: ближайший сегмент, стейт обновляет --seg-index эффектом,
    // а высота плавно догоняет максимум — панель «вырастает» к сегменту.
    const snapped = clamp(drag.index + Math.round(drag.delta / drag.step), 0, Math.max(0, count - 1));
    const from = squashRef.current;
    animateSquash((t) => from + (1 - from) * (1 - (1 - t) ** 5));
    if (snapped !== index) onIndexChange(snapped);
  };

  const handleClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!suppressClickRef.current) return;
    event.preventDefault();
    event.stopPropagation();
  };

  return {
    /** Трек контрола: сюда приезжают ref и pointer-обработчики драга. */
    trackRef,
    /** Панель активного сегмента. */
    thumbRef,
    trackProps: {
      onKeyDown: radioNavigation(index, count, select),
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerEnd,
      onPointerCancel: handlePointerEnd,
      onClickCapture: handleClickCapture,
    },
    /** Выбор сегмента кликом — с волной высоты. */
    select,
  };
}
