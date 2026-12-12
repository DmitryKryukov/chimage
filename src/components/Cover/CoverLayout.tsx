import type { ReactNode } from 'react';
import { NoiseLayer } from '../NoiseLayer/NoiseLayer';
import { PatternLayer } from '../PatternLayer/PatternLayer';
import { BulletStarGlyph } from '../Icon/bulletStarGlyph';

// Общая разметка редактора и серверного рендера. Интерактивные поля передаёт редактор.
export function CoverLayout({ title, body, card }: {
  title: ReactNode;
  body: ReactNode;
  card: ReactNode;
}) {
  return (
    <>
      <PatternLayer />
      <div className="cover__update">
        <header className="cover-title">{title}</header>
        <div className="cover__text">{body}</div>
      </div>
      {card}
      <NoiseLayer />
    </>
  );
}

type RowType = 'list' | 'tagline';

export function rowLayout(type: RowType, prefix: string, text: string) {
  const block = type === 'list' ? 'bullets-list' : 'tagline-block';
  const hasText = !!text.trim();
  const hasPrefix = !!prefix.trim();
  const item = block + '__item';
  const className = ['optional-prefix-row', item, !hasText && item + '--blank',
    !hasText && !hasPrefix && item + '--empty'].filter(Boolean).join(' ');
  return {
    className,
    empty: !hasText && !hasPrefix,
    hidePrefix: hasText && !hasPrefix,
    prefixClass: type === 'list' ? 'bullets-list__prefix' : 'tagline-block__caption-prefix',
    textClass: type === 'list' ? 'bullets-list__content' : 'tagline-block__caption-text',
  };
}

export function RowContent({ type, children }: { type: RowType; children: ReactNode }) {
  return (
    <>
      {type === 'list' && <BulletStarGlyph className="bullets-list__star" size={23} />}
      <p className={type === 'list' ? 'bullets-list__text' : 'tagline-block__caption'}>{children}</p>
    </>
  );
}
