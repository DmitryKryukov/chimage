import { useCallback, useRef } from 'react';

/**
 * Колбэк со стабильной идентичностью: свежая функция читается из ref,
 * поэтому эффекты и мемо-листья не пересоздаются на каждый рендер.
 */
export function useStableCallback<A extends unknown[], R>(
  fn: (...args: A) => R,
): (...args: A) => R {
  const ref = useRef(fn);
  ref.current = fn;
  return useCallback((...args: A) => ref.current(...args), []);
}
