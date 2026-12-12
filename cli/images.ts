import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { ImageState } from '../src/types/cover';
import { normalizeImageSrc, SAMPLE_IMAGE_SRC } from '../src/utils/image';
import { InputError, ioError } from './errors';

const png = Buffer.from('89504e470d0a1a0a', 'hex');

function detectFormat(bytes: Buffer) {
  if (bytes.subarray(0, 8).equals(png)) {
    // libvips может прочесть только первый кадр APNG как обычный PNG.
    for (let i = 8; i + 12 <= bytes.length; i += 12 + bytes.readUInt32BE(i)) {
      const chunk = bytes.toString('latin1', i + 4, i + 8);
      if (chunk === 'acTL') throw new InputError('Анимации APNG не поддерживаются');
      if (chunk === 'IDAT') break;
    }
    return 'png';
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg';
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  throw new InputError('Ожидается статическое изображение PNG, JPEG или WebP');
}

async function checkImage(bytes: Buffer, declared?: string) {
  const format = detectFormat(bytes);
  if (declared && format !== declared) throw new InputError('Тип data URL не совпадает с содержимым файла');
  const { default: sharp } = await import('sharp');
  try {
    const image = sharp(bytes, { failOn: 'warning' });
    const metadata = await image.metadata();
    if ((metadata.pages ?? 1) > 1 || metadata.delay) throw new InputError('Анимации не поддерживаются');
    // Декодируем до конца, чтобы отсечь повреждённые данные ещё до запуска браузера.
    await image.resize(1, 1, { fit: 'fill' }).raw().toBuffer();
  } catch (error) {
    if (error instanceof InputError) throw error;
    throw new InputError('Не удалось прочитать изображение. Проверьте целостность и размер файла');
  }
  return format;
}

export async function resolveImage(image: ImageState, raw: Record<string, unknown>, base: string) {
  if ('file' in raw) {
    if ('src' in raw) throw new InputError('image.file и image.src нельзя указывать одновременно');
    if (image.mode !== 'upload') throw new InputError('image.file требует image.mode = "upload"');
    if (typeof raw.file !== 'string' || !raw.file.trim() || raw.file.includes('\0') ||
        /^(?:[a-z][\w+.-]*:|\/\/)/i.test(raw.file)) {
      throw new InputError('image.file — укажите путь к локальной картинке');
    }
    const file = resolve(base, raw.file);
    const bytes = await readFile(file).catch(error => { throw ioError('image.file — не удалось прочитать', file, error); });
    const format = await checkImage(bytes);
    return { image: { ...image, src: `data:image/${format};base64,${bytes.toString('base64')}` }, file };
  }

  const { src } = image;
  if (src !== null && normalizeImageSrc(src) !== SAMPLE_IMAGE_SRC) {
    if (src.startsWith('data:image/') && src.includes('…')) {
      throw new InputError('image.src — скопируйте полный data URL из редактора или укажите image.file');
    }
    const header = /^data:image\/(png|jpeg|webp);base64,/i.exec(src);
    if (!header) throw new InputError('image.src — нужен data URL PNG, JPEG или WebP. Для локального файла используйте image.file. Сетевые URL запрещены');
    const encoded = src.slice(header[0].length);
    const bytes = Buffer.from(encoded, 'base64');
    if (!encoded || bytes.toString('base64') !== encoded) throw new InputError('image.src — некорректный base64');
    await checkImage(bytes, header[1].toLowerCase());
  }
  return { image: image.mode === 'placeholder' ? { ...image, src: null } : image, file: undefined };
}
