import { useEffect } from 'react';
import { useCoverImageImport } from '../context/CoverContext';
import { createImageDropHandlers } from '../utils/imageDrop';

/** Файлы принимаются над холстом, сайдбаром, текстовыми полями и свободным фоном. */
export function useImageDrop() {
  const importImage = useCoverImageImport();
  useEffect(() => {
    const { onDragOver, onDrop } = createImageDropHandlers((file) => {
      void importImage(file).catch((error: unknown) => console.error('Не удалось загрузить картинку:', error));
    });
    document.addEventListener('dragover', onDragOver);
    document.addEventListener('drop', onDrop);
    return () => {
      document.removeEventListener('dragover', onDragOver);
      document.removeEventListener('drop', onDrop);
    };
  }, [importImage]);
}
