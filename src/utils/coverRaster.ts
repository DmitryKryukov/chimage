import { toSvg } from 'html-to-image';

const CANVAS_LIMIT = 16384;

export interface PreparedCover {
  image: HTMLImageElement;
  width: number;
  height: number;
}

/** Узел уже содержит только слои экспорта. Геометрия и SVG общие для всех масштабов. */
export async function prepareCover(snapshot: HTMLElement, requiredScale?: number, fontEmbedCSS?: string): Promise<PreparedCover> {
  const width = snapshot.offsetWidth;
  const height = snapshot.offsetHeight;
  if (requiredScale && Math.max(width, height) * requiredScale > CANVAS_LIMIT) {
    const advice = height <= CANVAS_LIMIT ? 'Выберите --scale 1.' : 'Сократите текст.';
    throw new Error(`Размер ${width * requiredScale}×${height * requiredScale} превышает лимит ${CANVAS_LIMIT} px. ${advice}`);
  }
  const image = new Image();
  image.src = await toSvg(snapshot, {
    width, height, fontEmbedCSS,
    style: { transform: 'none', transformOrigin: 'top left' },
  });
  await image.decode();
  // В Chromium разметка встроенных шрифтов завершается в следующей задаче.
  if (navigator.vendor !== 'Apple Computer, Inc.') {
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  return { image, width, height };
}

export async function rasterizeCover({ image, width, height }: PreparedCover, scale: number) {
  const canvas = document.createElement('canvas');
  // Сохраняем ограничение html-to-image для очень длинных обложек.
  const ratio = Math.min(scale, CANVAS_LIMIT / Math.max(width, height));
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Не удалось отрисовать обложку');
  // WebKit начинает декодировать картинки внутри foreignObject при первом
  // drawImage. Повторно рисуем тот же SVG после обновления вложенных слоёв.
  if (navigator.vendor === 'Apple Computer, Inc.') {
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    ctx.getImageData(0, 0, 1, 1);
    await new Promise(resolve => setTimeout(resolve, 100));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function toPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Не удалось собрать PNG')), 'image/png');
  });
}
