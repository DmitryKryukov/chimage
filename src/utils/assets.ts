/** Текстуры карточки в public/assets — их ждут и рендер экспорта, и стартовая анимация. */
export const COVER_TEXTURES = ['noise.png', 'foiling.webp', 'pattern-mask.svg', 'pattern-dots.svg'];

/** Картинка декодирована и готова к отрисовке. Отказ не блокирует: его решает вызывающий. */
export function decodeAsset(src: string): Promise<void> {
  const image = new Image();
  image.src = src;
  return image.decode().then(() => undefined);
}

/** Все объявленные шрифты загружены: сабсеты подгружаются браузером только при использовании. */
export function fontsReady(): Promise<void> {
  return Promise.all(Array.from(document.fonts, face => face.load().catch(() => {}))).then(() => undefined);
}
