import type { CoverState } from '../types/cover';
import { decodeCoverState } from '../state/coverSchema';
import { paragraphsToJsonText } from './plaintext';
import { typografCover } from './coverTypography';
import { CoverInputError } from './coverErrors';

/** Сериализация текущего состояния в человекочитаемый JSON (2 пробела). */
export function coverToJson(state: CoverState, imageSrc = state.image.src): string {
  // Только активная конструкция: JSON описывает то, что реально на обложке.
  const section =
    state.type === 'list'
      ? {
          list: {
            items: state.list.items.map((item) => ({ prefix: item.prefix, text: item.text })),
          },
        }
      : state.type === 'plaintext'
        ? {
            plaintext: {
              subheaderEnabled: state.plaintext.subheaderEnabled,
              subheader: state.plaintext.subheader,
              text: paragraphsToJsonText(state.plaintext.paragraphs),
            },
          }
        : {
            tagline: {
              items: state.tagline.items.map((item) => ({ title: item.title, text: item.text })),
            },
          };

  return JSON.stringify(
    {
      type: state.type,
      title: state.title,
      ...section,
      image: {
        mode: state.image.mode,
        platform: state.image.platform,
        src: imageSrc,
      },
    },
    null,
    2,
  ).replaceAll('\u2028', '\\u2028');
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error: unknown) {
    const detail = error instanceof Error ? error.message : String(error);
    const line = /\bline (\d+)/i.exec(detail)?.[1];
    const hint = line ? `Ошибка в JSON на строке ${line}` : 'Проверьте формат JSON';
    throw new CoverInputError(hint, `Невалидный JSON: ${detail}`);
  }
}

/** Отдельный файл не может ссылаться на свёрнутую картинку из текущего черновика. */
export function jsonFileToCover(text: string, current: CoverState): CoverState {
  const raw = parseJson(text);
  if (!raw || typeof raw !== 'object' || !Object.keys(current).some(key => key in raw)) {
    throw new CoverInputError('В файле нет полей обложки Chimage');
  }
  if ('image' in raw && raw.image && typeof raw.image === 'object' && 'file' in raw.image) {
    throw new CoverInputError('Добавьте в JSON картинку вместо пути к файлу');
  }
  const cover = decodeCoverState(raw, current);
  const src = cover.image.src;
  if (src?.startsWith('data:image/') && src.includes('…')) {
    throw new CoverInputError('Скопируйте JSON целиком, вместе с картинкой');
  }
  return typografCover(cover);
}

/** Невалидный черновик не изменяет последнее валидное состояние. */
export function jsonToCover(text: string, current: CoverState, foldedSrc?: string | null): CoverState {
  const raw = parseJson(text);
  // Подставляем оригинал после разбора короткого черновика. Полный base64
  // не приходится сериализовать и разбирать при каждом введённом символе.
  if (foldedSrc != null && raw !== null && typeof raw === 'object' && !Array.isArray(raw)) {
    const image = (raw as Record<string, unknown>).image;
    if (image !== null && typeof image === 'object' && !Array.isArray(image)) {
      const record = image as Record<string, unknown>;
      if (typeof record.src === 'string' && record.src.startsWith('data:image/') && record.src.includes('…')) {
        record.src = foldedSrc;
      }
    }
  }
  return decodeCoverState(raw, current);
}
