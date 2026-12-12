import { isImageFile } from './image';

export function isJsonFile(file: File): boolean {
  return /\.json$/i.test(file.name) || /^(application|text)\/json(?:;|$)/i.test(file.type);
}

export function droppedFile(files: FileList) {
  return Array.from(files).find(file => isJsonFile(file) || isImageFile(file));
}

/** Файловый drag не должен открывать документ вместо редактора. */
export function createFileDropHandlers(onFile: (file: File) => void, onUnsupported?: () => void) {
  return {
    onDragOver(event: DragEvent) {
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    },
    onDrop(event: DragEvent) {
      if (event.defaultPrevented || !event.dataTransfer?.files.length) return;
      event.preventDefault();
      const file = droppedFile(event.dataTransfer.files);
      if (file) onFile(file);
      else onUnsupported?.();
    },
  };
}
