import { useCallback, useLayoutEffect, useRef, type Dispatch } from 'react';
import type { CoverAction } from '../types/cover';
import { fileToDataUrl, validateImageFile } from '../utils/image';

/** Все способы загрузки разделяют одну очередь: последняя выбранная картинка побеждает. */
export function useImageImport(dispatch: Dispatch<CoverAction>, documentRevision: number) {
  const requestRef = useRef(0);
  useLayoutEffect(() => {
    // Сброс, Undo/Redo и размонтирование отменяют ещё читающийся файл.
    requestRef.current += 1;
    return () => { requestRef.current += 1; };
  }, [documentRevision]);

  return useCallback(async (file: File) => {
    const problem = validateImageFile(file);
    if (problem) throw new Error(problem);
    const request = ++requestRef.current;
    const src = await fileToDataUrl(file);
    if (request === requestRef.current) dispatch({ type: 'set-image-src', value: src });
  }, [dispatch]);
}
