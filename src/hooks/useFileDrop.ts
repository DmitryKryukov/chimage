import { useEffect } from 'react';
import { useShowError } from '../components/ErrorToasts/ErrorToasts';
import { useCoverFileImport } from '../context/CoverContext';
import { createFileDropHandlers, isJsonFile } from '../utils/fileDrop';
import { useStableCallback } from './useStableCallback';

/** Файлы принимаются над холстом, сайдбаром, текстовыми полями и свободным фоном. */
export function useFileDrop(onCoverLoaded: () => void) {
  const { importImage, importCover } = useCoverFileImport();
  const showError = useShowError();
  const handleFile = useStableCallback(async (file: File) => {
    if (isJsonFile(file)) {
      if (await importCover(file)) onCoverLoaded();
    } else {
      await importImage(file);
    }
  });

  useEffect(() => {
    const { onDragOver, onDrop } = createFileDropHandlers(handleFile, () => {
      showError('Перетащите файл JSON или изображение.');
    });
    document.addEventListener('dragover', onDragOver);
    document.addEventListener('drop', onDrop);
    return () => {
      document.removeEventListener('dragover', onDragOver);
      document.removeEventListener('drop', onDrop);
    };
  }, [handleFile, showError]);
}
