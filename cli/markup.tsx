import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CoverLayout, RowContent, rowLayout } from '../src/components/Cover/CoverLayout';
import { CardLayout } from '../src/components/MemeFrame/CardLayout';
import type { CoverState } from '../src/types/cover';

function Text({ className, value }: { className: string; value: string }) {
  return <span className={`inline-text inline-text--inline ${className}`}>{value}</span>;
}

function Entity({ as: Tag = 'div', className = '', children }: {
  as?: 'div' | 'li';
  className?: string;
  children: ReactNode;
}) {
  return <Tag className={`cover-entity ${className}`}><div className="cover-entity__clip">{children}</div></Tag>;
}

function Row({ type, prefix, text }: { type: 'list' | 'tagline'; prefix: string; text: string }) {
  const layout = rowLayout(type, prefix, text);
  if (layout.empty) return null;
  return (
    <Entity as="li" className={layout.className}>
      <RowContent type={type}>
        {!layout.hidePrefix && (
          <span className="optional-prefix">
            <span className="optional-prefix__content">
              <Text className={layout.prefixClass} value={prefix} />
              <span className="optional-prefix__space"> </span>
            </span>
          </span>
        )}
        <Text className={layout.textClass} value={text} />
      </RowContent>
    </Entity>
  );
}

function Body({ state }: { state: CoverState }) {
  switch (state.type) {
    case 'list':
      return <ul className="bullets-list">{state.list.items.map(item =>
        <Row key={item.id} type="list" prefix={item.prefix} text={item.text} />)}</ul>;
    case 'tagline':
      return <ul className="tagline-block">{state.tagline.items.map(item =>
        <Row key={item.id} type="tagline" prefix={item.title} text={item.text} />)}</ul>;
    case 'plaintext': {
      const { subheaderEnabled, subheader, paragraphs } = state.plaintext;
      return (
        <div className="plaintext-block">
          {subheaderEnabled && subheader.trim() && (
            <Entity className="plaintext-block__subheader-entity">
              <Text className="plaintext-block__subheader" value={subheader} />
            </Entity>
          )}
          <div className="inline-text plaintext-block__text">
            {paragraphs.filter(p => p.text.trim()).map(p => (
              <div key={p.id}>{p.text}{p.text.endsWith('\n') && <br />}</div>
            ))}
          </div>
        </div>
      );
    }
  }
}

// React экранирует текст и атрибуты. В Chromium отправляется готовая разметка без гидратации.
export function coverMarkup(state: CoverState) {
  return renderToStaticMarkup(
    <div className="cover">
      <CoverLayout
        title={<Text className="cover-title__text" value={state.title} />}
        body={<div className="text-block"><Entity><Body state={state} /></Entity></div>}
        card={<CardLayout image={state.image} />}
      />
    </div>,
  );
}
