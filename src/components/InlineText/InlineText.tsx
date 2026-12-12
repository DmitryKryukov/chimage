import { useLayoutEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { useCoverHistoryRevision } from '../../context/CoverContext';
import { insertTextAtCaret } from '../../utils/selection';
import { typograf } from '../../utils/typograf';
import './InlineText.scss';
import { devRender } from '../../dev/renderProbe';

interface InlineTextProps {
  fieldId: string;
  value: string;
  onChange: (value: string) => void;
  /** Дополнительные классы блока (текстовые слои обложки). */
  className?: string;
  /** Многострочный режим: блок-элемент, Enter вставляет перенос строки. */
  multiline?: boolean;
  placeholder?: string;
  ariaLabel?: string;
}

/**
 * Редактируемый текст прямо в обложке. Единый источник правды — значение
 * приходит из состояния, но не перезаписывается, пока пользователь печатает.
 */
export function InlineText({
  fieldId,
  value,
  onChange,
  className = '',
  multiline = false,
  placeholder,
  ariaLabel,
}: InlineTextProps) {
  import.meta.env.DEV && devRender('InlineText');
  const ref = useRef<HTMLElement | null>(null);
  const editingRef = useRef(false);
  const composingRef = useRef(false);
  const historyRevision = useCoverHistoryRevision();
  const lastHistoryRevision = useRef(historyRevision);

  useLayoutEffect(() => {
    const el = ref.current;
    const restored = historyRevision !== lastHistoryRevision.current;
    lastHistoryRevision.current = historyRevision;
    if (el && (!editingRef.current || restored) && el.textContent !== value) {
      el.textContent = value;
    }
    if (el) el.dataset.empty = String(!(el.textContent ?? '').trim());
  }, [value, historyRevision]);

  /**
   * Коммит DOM-текста в состояние. Во время ввода неразрывные пробелы
   * сводятся к обычным (как раньше), а по блюру текст типографируется —
   * типографика проявляется, когда редактирование закончено.
   */
  const commit = (typografize = false) => {
    const el = ref.current;
    if (!el) return;
    // Во время IME-композиции текст неполный — не коммитим и не трогаем DOM.
    if (composingRef.current) return;
    const raw = el.textContent ?? '';
    const next = typografize ? typograf(raw) : raw.replace(/\u00a0/g, ' ');
    // После удаления браузер может оставить <br> или пустые текстовые узлы.
    // :empty их не учитывает как визуально пустое поле.
    el.dataset.empty = String(!next.trim());
    if (next !== value) onChange(next);
    if (el.textContent !== next) el.textContent = next;
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const el = event.currentTarget;
    if (event.key === 'Escape') {
      event.preventDefault();
      el.blur();
      return;
    }
    if (event.key === 'Enter') {
      if (composingRef.current || event.nativeEvent.isComposing) return;
      event.preventDefault();
      if (multiline || event.shiftKey) {
        insertTextAtCaret('\n');
        commit();
      } else {
        el.blur();
      }
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLElement>) => {
    event.preventDefault();
    insertTextAtCaret(event.clipboardData.getData('text/plain'));
    commit();
  };

  const placeEmptyCaretAtStart = () => {
    const el = ref.current;
    if (!el || (el.textContent ?? '').trim()) return;
    const selection = window.getSelection();
    if (!selection) return;
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
  };

  const modifiers = multiline ? '' : ' inline-text--inline';
  const classes = `inline-text${modifiers}${className ? ` ${className}` : ''}`;

  const sharedProps = {
    ref: (node: HTMLElement | null) => {
      ref.current = node;
    },
    className: classes,
    contentEditable: true,
    suppressContentEditableWarning: true,
    spellCheck: false,
    role: 'textbox' as const,
    'aria-label': ariaLabel,
    'data-field': fieldId,
    'data-placeholder': placeholder,
    'data-empty': !value.trim(),
    onInput: () => commit(),
    onKeyDown: handleKeyDown,
    onPaste: handlePaste,
    onPointerUp: placeEmptyCaretAtStart,
    onCompositionStart: () => {
      composingRef.current = true;
    },
    onCompositionEnd: () => {
      composingRef.current = false;
      commit();
    },
    onFocus: () => {
      editingRef.current = true;
      placeEmptyCaretAtStart();
    },
    onBlur: () => {
      editingRef.current = false;
      commit(true);
    },
  };

  return multiline ? <div {...sharedProps} /> : <span {...sharedProps} />;
}
