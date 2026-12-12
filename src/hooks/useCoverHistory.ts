import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { flushSync } from 'react-dom';
import type { CoverAction, CoverState } from '../types/cover';
import { coverHistoryReducer, createCoverHistory } from '../state/coverHistory';
import { captureHistorySelection } from '../utils/historySelection';

export type HistoryDirection = 'undo' | 'redo';
export interface CoverHistoryCommands {
  undo: () => void;
  redo: () => void;
  registerDraft: (handler: (direction: HistoryDirection) => boolean) => () => void;
}

export function useCoverHistory(initialState: CoverState) {
  const [state, send] = useReducer(coverHistoryReducer, initialState, createCoverHistory);
  const draftRef = useRef<((direction: HistoryDirection) => boolean) | null>(null);
  const composingRef = useRef(false);

  const dispatch = useCallback((action: CoverAction) => {
    send({ type: 'change', action, at: performance.now() });
  }, []);
  const run = useCallback((direction: HistoryDirection) => {
    const restoreSelection = captureHistorySelection();
    // Восстанавливаем и DOM, и каретку до следующего ввода, в том числе если
    // пользователь нажал новую клавишу раньше следующего animation frame.
    flushSync(() => {
      send({ type: draftRef.current?.(direction) ? 'break-group' : direction });
    });
    restoreSelection?.();
  }, []);
  const commands = useMemo<CoverHistoryCommands>(() => ({
    undo: () => run('undo'),
    redo: () => run('redo'),
    registerDraft: handler => {
      draftRef.current = handler;
      return () => { if (draftRef.current === handler) draftRef.current = null; };
    },
  }), [run]);

  useEffect(() => {
    let inputType = '';
    const breakGroup = () => send({ type: 'break-group' });
    const keydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || composingRef.current) return;
      if ((event.metaKey || event.ctrlKey) && !event.altKey &&
        (event.code === 'KeyZ' || event.key.toLowerCase() === 'z')) {
        event.preventDefault();
        run(event.shiftKey ? 'redo' : 'undo');
      } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) {
        breakGroup();
      }
    };
    const beforeInput = (event: InputEvent) => {
      if (event.isComposing || composingRef.current) return;
      if ((event.inputType === 'historyUndo' || event.inputType === 'historyRedo') && event.cancelable) {
        event.preventDefault();
        run(event.inputType === 'historyUndo' ? 'undo' : 'redo');
        return;
      }
      if (inputType !== event.inputType || event.inputType === 'insertFromPaste') breakGroup();
      inputType = event.inputType;
    };
    const compositionStart = () => { composingRef.current = true; breakGroup(); };
    const compositionEnd = () => { composingRef.current = false; };
    document.addEventListener('keydown', keydown, true);
    document.addEventListener('beforeinput', beforeInput, true);
    document.addEventListener('focusin', breakGroup, true);
    document.addEventListener('pointerdown', breakGroup, true);
    document.addEventListener('compositionstart', compositionStart, true);
    document.addEventListener('compositionend', compositionEnd, true);
    return () => {
      document.removeEventListener('keydown', keydown, true);
      document.removeEventListener('beforeinput', beforeInput, true);
      document.removeEventListener('focusin', breakGroup, true);
      document.removeEventListener('pointerdown', breakGroup, true);
      document.removeEventListener('compositionstart', compositionStart, true);
      document.removeEventListener('compositionend', compositionEnd, true);
    };
  }, [run]);

  return { ...state, dispatch, commands };
}
