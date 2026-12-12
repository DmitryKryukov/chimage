/** Текстуры карточки в public/assets — их ждут и рендер экспорта, и стартовая анимация. */
export const COVER_TEXTURES = ['noise.png', 'foiling.webp', 'pattern-mask.svg', 'pattern-dots.svg'];

/** Режим запроса должен совпадать с CSS, иначе WebKit загрузит маску дважды. */
export function decodeCoverTexture(name: string): Promise<void> {
  const image = new Image();
  if (name === 'pattern-mask.svg') image.crossOrigin = 'anonymous';
  image.src = `./assets/${name}`;
  return image.decode();
}
