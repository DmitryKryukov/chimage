import { getFontEmbedCSS } from 'html-to-image';
import { prepareCover, rasterizeCover, toPngBlob, type PreparedCover } from './utils/coverRaster';
import './styles/cover.scss';
import './styles/render.scss';

declare global {
  interface Window {
    __chimageRender: {
      ready: boolean;
      prepare(markup: string, maxScale: number): Promise<void>;
      render(scale: number, endpoint: string): Promise<void>;
    };
  }
}

const root = document.getElementById('root')!;

// html-to-image может пропустить недоступный CSS-ресурс. Проверяем его до экспорта.
async function loadResources() {
  const faces = Array.from(document.fonts).filter(face => face.family.replace(/["']/g, '') === 'Google Sans');
  if (!faces.length) throw new Error('Не найдены шрифты Google Sans');
  const textures = ['noise.png', 'foiling.png', 'pattern-mask.svg', 'pattern-dots.svg'];
  await Promise.all([
    ...faces.map(face => face.load().catch(() => { throw new Error('Не загружен шрифт Google Sans'); })),
    ...textures.map(async name => {
      const image = new Image();
      image.src = './assets/' + name;
      await image.decode().catch(() => { throw new Error('Не загружена текстура ' + name); });
    }),
  ]);
}

let resources: Promise<void> | undefined;
let fonts: Promise<string> | undefined;
let current: PreparedCover | undefined;

window.__chimageRender = {
  ready: true,
  async prepare(markup, maxScale) {
    current = undefined;
    // Только результат renderToStaticMarkup из CLI. На странице нет редактора и React.
    root.innerHTML = markup;
    const cover = root.querySelector<HTMLElement>('.cover');
    if (!cover) throw new Error('Не удалось создать обложку');
    try {
      await Promise.all([
        resources ??= loadResources(),
        ...Array.from(cover.querySelectorAll('img'), image => image.decode().catch(() => {
          throw new Error('Не удалось декодировать изображение обложки');
        })),
      ]);
      fonts ??= getFontEmbedCSS(cover);
      current = await prepareCover(cover, maxScale, await fonts);
    } finally {
      root.replaceChildren();
    }
  },
  async render(scale, endpoint) {
    if (!current) throw new Error('Сначала подготовьте обложку');
    const canvas = await rasterizeCover(current, scale);
    const png = await toPngBlob(canvas);
    canvas.width = 0;
    const response = await fetch(endpoint, { method: 'POST', body: png });
    if (!response.ok) throw new Error('Не удалось передать PNG');
  },
};
