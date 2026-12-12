import type { ImageState, Platform } from '../types/cover';
import { CoverInputError } from './coverErrors';

/** Текстуры карточки в public/assets — их ждут и рендер экспорта, и стартовая анимация. */
export const COVER_TEXTURES = ['noise.png', 'foiling.webp', 'pattern-mask.svg', 'pattern-dots.svg'];

export const PLACEHOLDER_BG = './assets/placeholder-bg.webp';
export const placeholderLogo = (platform: Platform) => `./assets/placeholder-logo-${platform}.webp`;

function decodeImage(src: string, anonymous = false): Promise<void> {
  const image = new Image();
  if (anonymous) image.crossOrigin = 'anonymous';
  image.src = src;
  return image.decode();
}

/** Режим запроса должен совпадать с CSS, иначе WebKit загрузит маску дважды. */
export function decodeCoverTexture(name: string): Promise<void> {
  return decodeImage(`./assets/${name}`, name === 'pattern-mask.svg');
}

/** Перед сменой обложки готовим видимые слои новой карточки. */
export async function decodeCardImage({ mode, platform, src }: ImageState): Promise<void> {
  try {
    if (mode === 'placeholder') {
      await Promise.all([decodeImage(PLACEHOLDER_BG), decodeImage(placeholderLogo(platform))]);
    } else if (src) {
      await decodeImage(src);
    }
  } catch {
    throw new CoverInputError(mode === 'placeholder'
      ? 'Не загрузилась иконка платформы'
      : 'Не удалось открыть картинку');
  }
}
