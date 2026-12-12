import {
  useLayoutEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react';
import './CoverViewport.scss';
import { devRender } from '../../dev/renderProbe';
import { useRubberOffset } from '../../hooks/useRubberOffset';
import { usePointerSurface } from '../../hooks/usePointerSurface';
import { coverTiltValues } from '../../utils/coverTilt';

const NATURAL_WIDTH = 1600;
const PADDING = 48;

interface CoverViewportProps {
  children: ReactNode;
  /** Натуральная высота обложки (px) — берётся из DOM. */
  coverRef: RefObject<HTMLDivElement>;
}

/**
 * Масштабирует обложку под рабочую область без скроллбаров.
 * Холст живой: его можно чуть-чуть подвинуть указателем — он идёт
 * с резиновым сопротивлением и после отпускания пружиной возвращается
 * назад (см. useRubberOffset). Смещение лежит на отдельном слое снаружи
 * обложки — экспорт PNG его не видит.
 */
export function CoverViewport({ children, coverRef }: CoverViewportProps) {
  import.meta.env.DEV && devRender('CoverViewport');
  const { viewportRef, shiftRef, viewportProps } = useRubberOffset();
  const stageRef = useRef<HTMLDivElement>(null);
  const { surfaceRef: tiltRef, hoverProps } = usePointerSurface(coverTiltValues);

  useLayoutEffect(() => {
    const area = viewportRef.current;
    const stage = stageRef.current;
    const cover = coverRef.current;
    if (!area || !stage) return;
    // Первое измерение — до показа кадра; далее используем готовые размеры
    // ResizeObserver без повторного синхронного layout на каждом шаге анимации.
    let width = area.clientWidth;
    let height = area.clientHeight;
    let coverHeight = cover?.offsetHeight ?? 640;
    let lastScale = -1;

    const update = () => {
      if (!width || !height || !coverHeight) return;
      const scale = Math.min((width - PADDING * 2) / NATURAL_WIDTH, (height - PADDING * 2) / coverHeight, 1);
      if (scale === lastScale) return;
      lastScale = scale;
      stage.style.transform = `scale(${scale})`;
    };

    update();
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === area) {
          width = Math.round(entry.contentRect.width);
          height = Math.round(entry.contentRect.height);
        } else if (entry.target === cover) {
          coverHeight = Math.round(entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height);
        }
      }
      // Transform не меняет layout. Запись прямо из observer попадает в тот
      // же кадр, а React не перерисовывается во время роста/схлопывания обложки.
      update();
    });
    observer.observe(area);
    if (cover) observer.observe(cover);
    return () => observer.disconnect();
  }, [coverRef, viewportRef]);

  return (
    <div className="cover-viewport" ref={viewportRef} {...viewportProps}>
      <div className="cover-viewport__shift" ref={shiftRef}>
        <div
          className="cover-viewport__stage"
          ref={stageRef}
          {...hoverProps}
        >
          <div className="cover-viewport__tilt" ref={tiltRef}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
