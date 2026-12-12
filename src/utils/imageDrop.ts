import { isImageFile } from './image';

/** Файловый drag не должен открывать изображение вместо редактора. */
export function createImageDropHandlers(onImage: (file: File) => void) {
  return {
    onDragOver(event: DragEvent) {
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    },
    onDrop(event: DragEvent) {
      // Локальная зона загрузки уже обработала файл и показала свою ошибку.
      if (event.defaultPrevented || !event.dataTransfer?.files.length) return;
      event.preventDefault();
      const file = Array.from(event.dataTransfer.files).find(isImageFile);
      if (file) onImage(file);
    },
  };
}
