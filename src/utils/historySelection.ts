import { editableSelection, editableText, setEditableSelection } from './editableSelection';

/** Перенос позиции каретки через заменённый фрагмент текста. */
export function mapHistoryOffset(before: string, after: string, offset: number): number {
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start += 1;
  let oldEnd = before.length;
  let newEnd = after.length;
  while (oldEnd > start && newEnd > start && before[oldEnd - 1] === after[newEnd - 1]) {
    oldEnd -= 1;
    newEnd -= 1;
  }
  const next = offset < start ? offset : offset >= oldEnd ? offset + newEnd - oldEnd : newEnd;
  return Math.max(0, Math.min(after.length, next));
}

export function captureHistorySelection(): (() => void) | undefined {
  const element = document.activeElement;
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
    const { value, selectionStart, selectionEnd, selectionDirection } = element;
    if (selectionStart === null || selectionEnd === null) return;
    return () => {
      if (!element.isConnected || document.activeElement !== element) return;
      element.setSelectionRange(mapHistoryOffset(value, element.value, selectionStart),
        mapHistoryOffset(value, element.value, selectionEnd), selectionDirection ?? 'none');
    };
  }
  if (!(element instanceof HTMLElement) || !element.isContentEditable) return;
  const selection = editableSelection(element);
  if (!selection) return;
  const before = editableText(element);
  return () => {
    if (!element.isConnected || document.activeElement !== element) return;
    const after = editableText(element);
    setEditableSelection(element,
      mapHistoryOffset(before, after, selection.start),
      mapHistoryOffset(before, after, selection.end));
  };
}
