/** Канонический src встроенного образца карточки (public/assets, ссылка от документа). */
export const SAMPLE_IMAGE_SRC = './assets/meme-sample.webp';

/** Старые черновики и JSON вели на PNG и/или от корня домена — приводим к каноническому. */
const LEGACY_SAMPLE_SOURCES = ['/assets/meme-sample.png', './assets/meme-sample.png', 'assets/meme-sample.png'];

export function normalizeImageSrc(src: string | null): string | null {
  return src && LEGACY_SAMPLE_SOURCES.includes(src) ? SAMPLE_IMAGE_SRC : src;
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Не удалось прочитать файл'));
    reader.readAsDataURL(file);
  });
}

export function isImageFile(file: File): boolean {
  return file.type.startsWith('image/');
}

/**
 * Единая точка валидации загружаемого файла: возвращает текст ошибки
 * или null, если файл пригоден для карточки. Используют и зона загрузки
 * (показывает ошибку), и карточка обложки (молча игнорирует).
 */
export function validateImageFile(file: File | undefined | null): string | null {
  if (!file) return 'Файл не выбран';
  if (!isImageFile(file)) return 'Нужен файл изображения — PNG, JPEG, GIF или WebP';
  return null;
}
