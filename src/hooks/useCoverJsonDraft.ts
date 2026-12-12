import { useLayoutEffect, useMemo, useRef, useState, type ClipboardEvent } from 'react';
import { useCoverDispatch, useCoverHistoryCommands, useCoverHistoryRevision } from '../context/CoverContext';
import type { CoverState } from '../types/cover';
import { coverToJson, jsonToCover } from '../utils/coverJson';
import { typografCover } from '../utils/coverTypography';
import { foldSrc, foldedLabel, isDataImage, readSrc } from '../utils/jsonImageFold';
import { useStableCallback } from './useStableCallback';

function compactJson(state: CoverState): string {
  const src = state.image.src;
  return coverToJson(state, isDataImage(src) ? foldedLabel(src) : src);
}

function displayedJson(state: CoverState, folded: boolean): string {
  return folded ? compactJson(state) : coverToJson(state);
}

/** Черновик, валидация и сворачивание картинки отделены от подсветки и DOM. */
export function useCoverJsonDraft(state: CoverState) {
  const dispatch = useCoverDispatch();
  const history = useCoverHistoryCommands();
  const historyRevision = useCoverHistoryRevision();
  const initialSrc = isDataImage(state.image.src) ? state.image.src : null;
  const initialLiteral = initialSrc === null ? null : JSON.stringify(foldedLabel(initialSrc));
  const [draft, setDraft] = useState(() => displayedJson(state, initialLiteral !== null));
  const [error, setError] = useState<string | null>(null);
  const foldedSrcRef = useRef(initialSrc);
  const foldedLiteralRef = useRef(initialLiteral);
  const preferFoldedRef = useRef(initialLiteral !== null);
  const canonical = useMemo(() => compactJson(state),
    [state.type, state.title, state.list, state.plaintext, state.tagline, state.image]);
  const lastCanonicalRef = useRef(canonical);
  const lastImageRef = useRef(state.image.src);
  const lastHistoryRevisionRef = useRef(historyRevision);
  const invalidRedoRef = useRef<{ draft: string; error: string; canonical: string; src: string | null } | null>(null);

  // Невалидный черновик не попадает в документ. Его отмена сначала возвращает
  // последний валидный JSON; Redo может восстановить и этот незавершённый ввод.
  const handleHistory = useStableCallback((direction: 'undo' | 'redo') => {
    if (direction === 'undo' && error) {
      invalidRedoRef.current = { draft, error, canonical, src: state.image.src };
      setDraft(displayedJson(state, preferFoldedRef.current));
      setError(null);
      return true;
    }
    if (direction === 'redo') {
      if (error) return true;
      const checkpoint = invalidRedoRef.current;
      if (checkpoint?.canonical === canonical && checkpoint.src === state.image.src) {
        setDraft(checkpoint.draft);
        setError(checkpoint.error);
        return true;
      }
    }
    return false;
  });
  useLayoutEffect(() => history.registerDraft(handleHistory), [history, handleHistory]);

  // Правки на обложке и сброс отражаются и в открытом JSON-редакторе.
  useLayoutEffect(() => {
    const restored = historyRevision !== lastHistoryRevisionRef.current;
    lastHistoryRevisionRef.current = historyRevision;
    if (canonical === lastCanonicalRef.current && state.image.src === lastImageRef.current && !restored) return;
    if (!restored) invalidRedoRef.current = null;
    lastCanonicalRef.current = canonical;
    lastImageRef.current = state.image.src;
    const src = state.image.src;
    const literal = isDataImage(src) ? JSON.stringify(foldedLabel(src)) : null;
    // Новый импорт складываем сразу; правки текста сохраняют выбор пользователя.
    const keepFolded = isDataImage(src) && (src !== foldedSrcRef.current || preferFoldedRef.current);
    preferFoldedRef.current = keepFolded;
    foldedSrcRef.current = isDataImage(src) ? src : null;
    foldedLiteralRef.current = literal;
    setDraft(keepFolded ? canonical : coverToJson(state));
    setError(null);
  }, [canonical, draft, state.image.src, historyRevision]);

  const srcValue = readSrc(draft);
  const isFolded = foldedLiteralRef.current !== null && draft.includes(foldedLiteralRef.current);
  const showFold = isDataImage(srcValue);

  const parseDraft = (value: string) => {
    return jsonToCover(value, state, foldedSrcRef.current);
  };

  const handleChange = (value: string) => {
    invalidRedoRef.current = null;
    setDraft(value);
    try {
      const next = parseDraft(value);
      const displayedSrc = readSrc(value);
      if (displayedSrc !== undefined) {
        preferFoldedRef.current = isDataImage(displayedSrc) && displayedSrc.includes('…');
      }
      lastCanonicalRef.current = compactJson(next);
      lastImageRef.current = next.image.src;
      dispatch({ type: 'hydrate', value: next });
      setError(null);
      foldedSrcRef.current = isDataImage(next.image.src) ? next.image.src : null;
      // Смена типа прямо в JSON: пересобираем черновик под новую секцию,
      // сохраняя свёрнутость dataURL, чтобы поле продолжало описывать экран.
      if (next.type !== state.type) {
        setDraft(displayedJson(next, preferFoldedRef.current && isDataImage(next.image.src)));
      }
    } catch (parseError: unknown) {
      setError(
        parseError instanceof Error ? parseError.message : 'Не удалось разобрать конфиг',
      );
    }
  };

  const toggleFold = () => {
    invalidRedoRef.current = null;
    const literal = foldedLiteralRef.current;

    if (isFolded && literal !== null) {
      const src = foldedSrcRef.current;
      if (src === null) return;
      preferFoldedRef.current = false;
      setDraft(draft.replace(literal, JSON.stringify(src)));
      return;
    }

    let current = readSrc(draft);
    if (!isDataImage(current)) return;
    // Изменённая подпись не должна затирать полный src — возвращаем его.
    if (current.includes('…') && foldedSrcRef.current !== null) {
      current = foldedSrcRef.current;
    }
    const nextLiteral = JSON.stringify(foldedLabel(current));
    preferFoldedRef.current = true;
    foldedLiteralRef.current = nextLiteral;
    foldedSrcRef.current = current;
    setDraft(foldSrc(draft, nextLiteral));
  };

  // Свёрнутый черновик визуален, но при копировании отдаём полный dataURL.
  const handleCopy = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const literal = foldedLiteralRef.current;
    const src = foldedSrcRef.current;
    if (literal === null || src === null) return;
    const selected = event.currentTarget.value.slice(
      event.currentTarget.selectionStart,
      event.currentTarget.selectionEnd,
    );
    const label = foldedLabel(src);
    let expanded: string;
    if (selected.includes(literal)) {
      expanded = selected.replace(literal, JSON.stringify(src));
    } else if (selected.includes(label)) {
      // Выделили только значение без кавычек (двойной клик по строке).
      expanded = selected.replace(label, src);
    } else {
      return;
    }
    event.preventDefault();
    event.clipboardData.setData('text/plain', expanded);
  };

  const handleBlur = () => {
    try {
      const next = typografCover(parseDraft(draft));
      lastCanonicalRef.current = compactJson(next);
      lastImageRef.current = next.image.src;
      dispatch({ type: 'hydrate', value: next });
      setDraft(displayedJson(next, preferFoldedRef.current));
      setError(null);
    } catch (parseError: unknown) {
      setError(parseError instanceof Error ? parseError.message : 'Не удалось разобрать конфиг');
    }
  };

  return { draft, error, isFolded, showFold, foldedLiteral: foldedLiteralRef.current,
    handleChange, handleCopy, handleBlur, toggleFold };
}
