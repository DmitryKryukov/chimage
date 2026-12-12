import { prepareCover, rasterizeCover, type PreparedCover } from './coverRaster';
import { waitForCoverReset } from './coverReset';

export { toPngBlob } from './coverRaster';

export async function renderCover(node: HTMLElement, scale: number) {
  await waitForCoverReset(node);
  await document.fonts.ready;
  // Снимок вне экрана: скрытие пустых строк и сброс наклона не должны
  // сдвигать живой холст или перезапускать его анимации во время экспорта.
  const host = document.createElement('div');
  host.className = 'is-exporting';
  host.inert = true;
  host.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none;opacity:0';
  const snapshot = node.cloneNode(true) as HTMLElement;
  snapshot.querySelectorAll('.holo-foil, .holo-glare, .meme-frame__input, .cover-entity--leaving')
    .forEach(el => el.remove());
  // Пустые абзацы нужны для каретки только в самом редакторе.
  snapshot.querySelectorAll('.plaintext-block__text > div').forEach(block => {
    if (!block.textContent?.trim()) block.remove();
  });
  // Углы и координаты света наследуются всеми слоями карточки. В снимке
  // они не нужны даже как CSS-переменные, которые html-to-image копирует.
  const surface = snapshot.querySelector('.meme-frame__surface');
  surface?.removeAttribute('data-hover');
  surface?.removeAttribute('style');
  host.append(snapshot);
  document.body.append(host);
  let prepared: PreparedCover;
  try {
    prepared = await prepareCover(snapshot);
  } finally {
    host.remove();
  }
  return rasterizeCover(prepared, scale);
}

// Safari требует вызова write в самом обработчике жеста, до первого await.
// При отказе в доступе всё равно ждём завершения рендера перед следующим экспортом.
export async function copyPngBlob(png: Promise<Blob>): Promise<void> {
  const write = async () => navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
  const [image, clipboard] = await Promise.allSettled([png, write()]);
  if (image.status === 'rejected') throw image.reason;
  if (clipboard.status === 'rejected') throw clipboard.reason;
}
