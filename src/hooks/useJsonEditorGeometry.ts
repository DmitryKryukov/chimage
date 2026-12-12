import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

interface JsonGeometryRefs {
  textareaRef: RefObject<HTMLTextAreaElement>;
  highlightRef: RefObject<HTMLPreElement>;
  codeRef: RefObject<HTMLDivElement>;
  gutterRef: RefObject<HTMLDivElement>;
  srcKeyRef: RefObject<HTMLSpanElement>;
  srcValueRef: RefObject<HTMLSpanElement>;
  foldButtonRef: RefObject<HTMLButtonElement>;
}

/** Геометрия в координатах документа; прокрутка не требует измерения строк. */
export function useJsonEditorGeometry({
  textareaRef, highlightRef, codeRef, gutterRef, srcKeyRef, srcValueRef, foldButtonRef,
}: JsonGeometryRefs, lines: string[], error: string | null) {
  const layoutRef = useRef<{ lines: string[]; width: number; positions: number[] }>();
  const foldPositionRef = useRef<{ left: number; top: number } | null>(null);
  const foldLeftRef = useRef<number | null>(null);

  const syncScroll = useCallback(() => {
    const textarea = textareaRef.current;
    const highlight = highlightRef.current;
    if (!textarea || !highlight) return;
    if (highlight.scrollTop !== textarea.scrollTop) highlight.scrollTop = textarea.scrollTop;
    if (highlight.scrollLeft !== textarea.scrollLeft) highlight.scrollLeft = textarea.scrollLeft;
    const top = highlight.scrollTop;
    const left = highlight.scrollLeft;
    const gutter = gutterRef.current;
    const transform = `translateY(${-top}px)`;
    if (gutter && gutter.style.transform !== transform) gutter.style.transform = transform;
    const button = foldButtonRef.current;
    const position = foldPositionRef.current;
    if (button && position) {
      const x = `${position.left - left}px`;
      const y = `${position.top - top}px`;
      if (button.style.left !== x) button.style.left = x;
      if (button.style.top !== y) button.style.top = y;
    }
  }, [textareaRef, highlightRef, gutterRef, foldButtonRef]);

  const measure = useCallback((editedLines?: string[]) => {
    const code = codeRef.current;
    const highlight = highlightRef.current;
    const rows = highlight?.firstElementChild?.children;
    const numbers = gutterRef.current?.children;
    const previous = layoutRef.current;
    const lines = editedLines ?? previous?.lines;
    if (!code || !highlight || !rows || !numbers || !lines) return;
    const rect = code.getBoundingClientRect();
    const originX = rect.left + code.clientLeft;
    const originY = rect.top + code.clientTop;
    const top = highlight.scrollTop;
    const left = highlight.scrollLeft;
    const width = highlight.clientWidth;
    const positions = previous?.positions ?? [];
    let first = 0;
    let end = rows.length;
    if (editedLines && previous?.width === width &&
        previous.lines.length === positions.length && lines.length === rows.length) {
      while (first < end && lines[first] === previous.lines[first]) first++;
      if (lines.length === previous.lines.length) {
        while (end > first && lines[end - 1] === previous.lines[end - 1]) end--;
      }
    }
    // Если первая неизменённая строка осталась на месте, переносы выше
    // не сдвинули и остальные номера. При resize и смене шрифта меряем всё.
    const changed: number[] = [];
    for (let i = first; i < rows.length; i++) {
      const y = rows[i].getBoundingClientRect().top - originY + top;
      if (i >= end && y === positions[i]) break;
      if (positions[i] !== y) changed.push(i);
      positions[i] = y;
    }
    positions.length = rows.length;
    layoutRef.current = { lines, width, positions };
    const key = srcKeyRef.current;
    const value = srcValueRef.current;
    if (key && foldButtonRef.current) {
      let x = foldLeftRef.current;
      if (value) {
        const range = document.createRange();
        range.selectNodeContents(value);
        const rects = range.getClientRects();
        const end = rects[rects.length - 1] ?? value.getBoundingClientRect();
        x = end.right - originX + left + 6;
        foldLeftRef.current = x;
      }
      if (x !== null) {
        const keyRect = key.getBoundingClientRect();
        foldPositionRef.current = {
          left: x, top: keyRect.top - originY + top + (keyRect.height - 16) / 2,
        };
      }
    }
    for (const index of changed) {
      const number = numbers[index] as HTMLElement | undefined;
      if (!number) continue;
      number.style.visibility = '';
      number.style.transform = `translateY(${positions[index]}px)`;
    }
    for (let i = rows.length; i < numbers.length; i++) {
      (numbers[i] as HTMLElement).style.visibility = 'hidden';
    }
    syncScroll();
  }, [codeRef, highlightRef, srcKeyRef, srcValueRef, foldButtonRef, gutterRef, syncScroll]);

  useLayoutEffect(() => measure(lines), [lines, error, measure]);
  useEffect(() => {
    const code = codeRef.current;
    if (!code) return;
    const remeasure = () => measure();
    const observer = new ResizeObserver(remeasure);
    observer.observe(code);
    document.fonts.addEventListener('loadingdone', remeasure);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener('loadingdone', remeasure);
    };
  }, [codeRef, measure]);

  return syncScroll;
}
