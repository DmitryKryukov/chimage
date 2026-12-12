import type { FocusEvent } from 'react';

/** Одна пара полей на каждую часть текста. Поиск нужен только при смене
 * фокуса и не зависит от позиции строки, в том числе во время удаления. */
export function showRelatedField(event: FocusEvent<HTMLElement>) {
  const field = event.target.dataset.field;
  if (!field) return;
  const fromCover = Boolean(event.target.closest('.cover'));
  const scope = fromCover ? '.sidebar__form:not([hidden])' : '.cover';
  const peer = event.currentTarget.querySelector<HTMLElement>(
    `${scope} [data-field="${CSS.escape(field)}"]:not(.cover-entity--leaving *)`,
  );
  if (!peer) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (fromCover) {
    peer.scrollIntoView({ block: 'nearest', behavior: reduced ? 'instant' : 'smooth' });
  }
  if (reduced) return;
  // Короткая подсказка гаснет сама. Фокус, выделение и вид PNG не меняются.
  peer.animate([
    {},
    { backgroundColor: 'rgb(122 162 255 / 0.24)', offset: 0.15 },
    {},
  ], { duration: 660, easing: 'ease-out' });
}
