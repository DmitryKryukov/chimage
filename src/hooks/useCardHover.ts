import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { createFoilRenderer, FOIL_SCALE } from '../components/HoloFoil/foilRenderer';
import { cardHoverValues } from '../utils/cardHover';
import { usePointerSurface } from './usePointerSurface';

/** Картинка и её фольга двигаются вместе; глубина есть только у плейсхолдера. */
export function useCardHover(depthEnabled: boolean) {
  const foilRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>();
  const renderer = useRef<ReturnType<typeof createFoilRenderer>>();
  const tilt = useRef({ x: 0, y: 0 });
  const values = useCallback((x: number, y: number, presence: number) =>
    cardHoverValues(x, y, depthEnabled, presence), [depthEnabled]);
  const draw = useCallback((x: number, y: number) => {
    tilt.current.x = x;
    tilt.current.y = y;
    renderer.current?.draw(x, y);
  }, []);
  const { surfaceRef, hoverProps } = usePointerSurface(values, draw);

  // В плейсхолдере фольга движется вместе с фоном под логотипом, в фото —
  // вместе с карточкой. Переносим тот же canvas, сохраняя контекст и маску.
  useLayoutEffect(() => {
    const host = foilRef.current;
    if (!host) return;
    const canvas = canvasRef.current ??= document.createElement('canvas');
    canvas.className = 'holo-foil__metal';
    host.prepend(canvas);
    const width = Math.round(canvas.clientWidth * FOIL_SCALE);
    const height = Math.round(canvas.clientHeight * FOIL_SCALE);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      renderer.current?.resize();
    }
    return () => canvas.remove();
  }, [depthEnabled]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const surface = surfaceRef.current;
    if (!canvas || !surface) return;
    const mask = new Image();
    const clear = () => {
      canvas.removeAttribute('data-ready');
      renderer.current?.dispose();
      renderer.current = undefined;
    };
    const init = () => {
      const foil = createFoilRenderer(canvas, mask);
      if (!foil) return;
      renderer.current = foil;
      if (surface.hasAttribute('data-hover')) foil.draw(tilt.current.x, tilt.current.y);
      canvas.setAttribute('data-ready', '');
    };
    const lost = (event: Event) => {
      event.preventDefault();
      clear();
    };
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', init);
    mask.onload = init;
    // Используем тот же запрос, что и резервная CSS-маска.
    mask.crossOrigin = 'anonymous';
    mask.src = './assets/holo-engraving-mask.webp';
    return () => {
      mask.onload = null;
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', init);
      clear();
    };
  }, [surfaceRef]);

  return { surfaceRef, hoverProps, foilRef };
}
