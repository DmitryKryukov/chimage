import { memo, useEffect, useMemo, useRef } from 'react';
import { Highlight, type PrismTheme } from 'prism-react-renderer';
import { useCoverMeta, useCoverText } from '../../context/CoverContext';
import type { CoverState } from '../../types/cover';
import { useCoverJsonDraft } from '../../hooks/useCoverJsonDraft';
import { useJsonEditorGeometry } from '../../hooks/useJsonEditorGeometry';
import { devRender } from '../../dev/renderProbe';
import { useShowError } from '../ErrorToasts/ErrorToasts';
import './JsonEditor.scss';

// Синтаксическая палитра — отдельный слой токенов оболочки (не статусы).
// Цвета приходят CSS-переменными, поэтому тема переключается без ре-рендера.
const JSON_THEME: PrismTheme = {
  plain: { color: 'var(--app-text)', backgroundColor: 'transparent' },
  styles: [
    { types: ['property'], style: { color: 'var(--app-syntax-key)' } },
    { types: ['string'], style: { color: 'var(--app-syntax-string)' } },
    { types: ['number'], style: { color: 'var(--app-syntax-number)' } },
    { types: ['boolean'], style: { color: 'var(--app-syntax-boolean)' } },
    { types: ['null'], style: { color: 'var(--app-syntax-null)' } },
    { types: ['punctuation', 'operator'], style: { color: 'var(--app-muted)' } },
  ],
};

const LineNumbers = memo(function LineNumbers({ count }: { count: number }) {
  return Array.from({ length: count }, (_, index) => (
    <span key={index} className="json-editor__line-number">{index + 1}</span>
  ));
});

/**
 * Режим JSON: единое поле с конфигурацией обложки. Черновик живёт в textarea
 * и является источником истины: каждый валидный разбор гидрирует состояние
 * (обложка меняется на лету), при ошибке формы остаются прежними.
 *
 * В JSON выводится только секция активной конструкции (list | plaintext |
 * tagline): поле описывает то, что реально рендерится на обложке.
 *
 * Подсветка — слой <pre> под прозрачной textarea: каретка, выделение и скролл
 * остаются нативными, а разметка Prism лишь повторяет тот же текст цветом.
 * Длинный dataURL картинки при входе свёрнут до `data:image/png;base64,…`;
 * шеврон в отступе строки разворачивает и сворачивает его. В буфер обмена
 * свёрнутая строка копируется уже полным dataURL.
 */
export const JsonEditor = memo(function JsonEditor() {
  import.meta.env.DEV && devRender('JsonEditor');
  const { title, list, plaintext, tagline } = useCoverText();
  const { type, image } = useCoverMeta();
  const state: CoverState = { type, title, list, plaintext, tagline, image };

  const { draft, error, isFolded, showFold, foldedLiteral,
    handleChange, handleCopy, handleBlur, toggleFold } = useCoverJsonDraft(state);
  const showError = useShowError();
  // Даём закончить ввод и закрываем сообщение, когда черновик исправлен.
  useEffect(() => {
    if (!error) return;
    let dismiss: (() => void) | undefined;
    const timer = window.setTimeout(() => { dismiss = showError(error); }, 600);
    return () => {
      window.clearTimeout(timer);
      dismiss?.();
    };
  }, [draft, error, showError]);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const highlightRef = useRef<HTMLPreElement | null>(null);
  const codeRef = useRef<HTMLDivElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const srcKeyRef = useRef<HTMLSpanElement | null>(null);
  const srcValueRef = useRef<HTMLSpanElement | null>(null);
  const foldButtonRef = useRef<HTMLButtonElement | null>(null);
  const lines = useMemo(() => draft.split('\n'), [draft]);
  const syncScroll = useJsonEditorGeometry({
    textareaRef, highlightRef, codeRef, gutterRef, srcKeyRef, srcValueRef, foldButtonRef,
  }, lines);

  return (
    <div className="json-editor">
      <div
        className={`json-editor__code${error ? ' json-editor__code--invalid' : ''}`}
        ref={codeRef}
      >
        <div className="json-editor__gutter" aria-hidden="true">
          <div className="json-editor__gutter-content" ref={gutterRef}>
            <LineNumbers count={lines.length} />
          </div>
        </div>
        <pre className="json-editor__highlight" ref={highlightRef} aria-hidden="true">
          <Highlight theme={JSON_THEME} code={draft} language="json">
            {({ tokens, getTokenProps }) => (
              <code>
                {tokens.map((line, lineIndex) => (
                  <span key={lineIndex} data-json-line>
                    {line.map((token, tokenIndex) => (
                      <span
                        key={tokenIndex}
                        ref={
                          token.content === foldedLiteral
                            ? srcValueRef
                            : token.types.includes('property') &&
                                token.content === '"src"'
                              ? srcKeyRef
                              : undefined
                        }
                        {...getTokenProps({ token })}
                      />
                    ))}
                    {lineIndex < tokens.length - 1 ? '\n' : '\u200b'}
                  </span>
                ))}
              </code>
            )}
          </Highlight>
        </pre>
        <textarea
          ref={textareaRef}
          className="json-editor__input"
          value={draft}
          onChange={(event) => handleChange(event.target.value)}
          onBlur={handleBlur}
          onScroll={syncScroll}
          onCopy={handleCopy}
          aria-label="JSON-конфигурация обложки"
          aria-invalid={error !== null}
          spellCheck={false}
          autoComplete="off"
          rows={24}
        />
        {showFold && (
          <button
            ref={foldButtonRef}
            type="button"
            className={`json-editor__fold${isFolded ? '' : ' json-editor__fold--open'}`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={toggleFold}
            aria-expanded={!isFolded}
            aria-label={isFolded ? 'Развернуть dataURL картинки' : 'Свернуть dataURL картинки'}
            title={isFolded ? 'Развернуть dataURL' : 'Свернуть dataURL'}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path
                d="M4.5 2.5L8 6l-3.5 3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
});
