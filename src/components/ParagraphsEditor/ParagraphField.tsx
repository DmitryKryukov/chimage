import { memo, useLayoutEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { useCoverActions } from '../../context/CoverContext';
import { useStableCallback } from '../../hooks/useStableCallback';
import type { Paragraph } from '../../types/cover';
import { editableSelection, editableText, setEditableSelection } from '../../utils/editableSelection';
import {
  PARAGRAPH_BREAK, breakDeletion, paragraphText, parseParagraphs, pastedText, typografParagraph,
} from '../../utils/plaintext';

const CLIPBOARD_TYPE = 'application/x-chimage-plaintext';

function renderText(root: HTMLElement, value: string) {
  root.replaceChildren(...value.split(PARAGRAPH_BREAK).map(text => {
    const block = document.createElement('div');
    block.textContent = text;
    // В pre-wrap последняя пустая строка без br не даёт места каретке.
    if (!text || text.endsWith('\n')) block.append(document.createElement('br'));
    return block;
  }));
}

/** Одна область выделения для всех абзацев в панели и на обложке. */
export const ParagraphField = memo(function ParagraphField({
  paragraphs, className,
}: {
  paragraphs: Paragraph[];
  className: string;
}) {
  const { setParagraphs } = useCoverActions();
  const ref = useRef<HTMLDivElement>(null);
  const composing = useRef(false);
  const value = paragraphText(paragraphs);

  useLayoutEffect(() => {
    const root = ref.current!;
    if (composing.current) return;
    // Пока идёт обычный набор, браузер сам ведёт каретку и выделение.
    if (!root.firstChild || editableText(root) !== value) renderText(root, value);
  }, [value]);

  const commit = (next: string, separate = false) => {
    if (next !== value) setParagraphs(parseParagraphs(next, paragraphs), separate);
  };

  const onInput = () => {
    if (composing.current) return;
    const root = ref.current!;
    const next = editableText(root);
    // После «выделить всё» браузер может оставить текст прямо в корне.
    if (!root.firstChild || Array.from(root.childNodes).some(node => node.nodeName !== 'DIV')) {
      const selection = editableSelection(root);
      renderText(root, next);
      if (selection) setEditableSelection(root, selection.start, selection.end);
    }
    commit(next);
  };

  const replaceSelection = (text: string, selection = editableSelection(ref.current!)) => {
    const root = ref.current!;
    if (!selection) return;
    const { start, end } = selection;
    const next = value.slice(0, start) + text + value.slice(end);
    renderText(root, next);
    setEditableSelection(root, start + text.length);
    // После программной вставки браузер сам не прокручивает панель к каретке.
    const caret = window.getSelection()?.focusNode;
    if (caret && root.closest('.sidebar')) {
      const block = caret instanceof Element ? caret : caret.parentElement;
      block?.scrollIntoView({ block: 'nearest' });
    }
    commit(next, true);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (composing.current || event.nativeEvent.isComposing) return;
    if (event.key === 'Escape') {
      event.currentTarget.blur();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      replaceSelection(event.shiftKey ? '\n' : PARAGRAPH_BREAK);
    }
  };

  // Виртуальная клавиатура может прислать только beforeinput без keydown.
  const beforeInput = useStableCallback((event: InputEvent) => {
    if (!event.cancelable || event.isComposing || composing.current) return;
    if (event.inputType === 'insertParagraph' || event.inputType === 'insertLineBreak') {
      event.preventDefault();
      replaceSelection(event.inputType === 'insertParagraph' ? PARAGRAPH_BREAK : '\n');
    } else if (event.inputType === 'deleteContentBackward' || event.inputType === 'deleteContentForward') {
      const selection = editableSelection(ref.current!);
      if (!selection) return;
      const range = breakDeletion(value, selection, event.inputType === 'deleteContentBackward');
      if (!range) return;
      event.preventDefault();
      replaceSelection('', range);
    }
  });
  useLayoutEffect(() => {
    const root = ref.current!;
    root.addEventListener('beforeinput', beforeInput);
    return () => root.removeEventListener('beforeinput', beforeInput);
  }, [beforeInput]);

  const copy = (event: ClipboardEvent<HTMLDivElement>) => {
    const selection = editableSelection(event.currentTarget);
    if (!selection || selection.start === selection.end) return;
    event.preventDefault();
    const text = value.slice(selection.start, selection.end);
    event.clipboardData.setData('text/plain', text.replaceAll(PARAGRAPH_BREAK, '\n\n'));
    event.clipboardData.setData(CLIPBOARD_TYPE, text);
    if (event.type === 'cut') replaceSelection('', selection);
  };

  return (
    <div
      ref={ref}
      className={className}
      contentEditable="plaintext-only"
      spellCheck={false}
      role="textbox"
      aria-multiline="true"
      aria-label="Текст"
      data-field="plaintext"
      data-placeholder="Текст"
      data-empty={!value}
      onInput={onInput}
      onKeyDown={onKeyDown}
      onCopy={copy}
      onCut={copy}
      onPaste={event => {
        event.preventDefault();
        const text = event.clipboardData.getData(CLIPBOARD_TYPE)
          || pastedText(event.clipboardData.getData('text/plain'));
        if (text) replaceSelection(text);
      }}
      onCompositionStart={() => { composing.current = true; }}
      onCompositionEnd={() => { composing.current = false; onInput(); }}
      onBlur={() => {
        if (!composing.current) commit(paragraphs.map(item => typografParagraph(item.text)).join(PARAGRAPH_BREAK));
      }}
    />
  );
});
