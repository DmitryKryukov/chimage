import { useLayoutEffect, useMemo, useRef, type Dispatch } from 'react';
import type { CoverAction, CoverState } from '../types/cover';
import { fileToDataUrl, validateImageFile } from '../utils/image';
import { decodeCardImage } from '../utils/assets';
import { jsonFileToCover } from '../utils/coverJson';
import { coverErrorMessage } from '../utils/coverErrors';
import { useStableCallback } from './useStableCallback';
import { useShowError } from '../components/ErrorToasts/ErrorToasts';

/** Картинка и JSON делят одну очередь, чтобы медленный файл не затёр следующий. */
export function useFileImport(cover: CoverState, dispatch: Dispatch<CoverAction>, documentRevision: number) {
  const showError = useShowError();
  const getCover = useStableCallback(() => cover);
  const requestRef = useRef(0);
  useLayoutEffect(() => {
    // Сброс, Undo/Redo и размонтирование отменяют ещё читающийся файл.
    requestRef.current += 1;
    return () => { requestRef.current += 1; };
  }, [documentRevision]);

  const importImage = useStableCallback(async (file: File) => {
    const problem = validateImageFile(file);
    if (problem) {
      showError(problem);
      return;
    }
    const request = ++requestRef.current;
    try {
      const src = await fileToDataUrl(file);
      if (request !== requestRef.current) return;
      await decodeCardImage({ ...getCover().image, mode: 'upload', src });
      if (request === requestRef.current) dispatch({ type: 'set-image-src', value: src });
    } catch (error) {
      if (request === requestRef.current) showError(coverErrorMessage(error, 'Не удалось прочитать файл'));
    }
  });

  const importCover = useStableCallback(async (file: File) => {
    const request = ++requestRef.current;
    try {
      const text = await file.text();
      if (request !== requestRef.current) return false;
      const current = getCover();
      const next = jsonFileToCover(text, current);
      if (next.image !== current.image) await decodeCardImage(next.image);
      if (request !== requestRef.current) return false;
      // Пропущенные в JSON поля могли изменить, пока грузилась картинка.
      const latest = getCover();
      dispatch({ type: 'import-cover', value: latest === current ? next : jsonFileToCover(text, latest) });
      return true;
    } catch (error) {
      if (request === requestRef.current) {
        showError(coverErrorMessage(error, 'Не удалось открыть файл'));
      }
      return false;
    }
  });

  return useMemo(() => ({ importImage, importCover }), [importImage, importCover]);
}
