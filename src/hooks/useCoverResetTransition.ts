import { useCallback, useLayoutEffect, useRef, useState, type AnimationEvent } from 'react';
import type { CoverState } from '../types/cover';
import { advanceCoverReset, type CoverResetTransition } from '../utils/coverReset';

/** Документ обновляется сразу; превью удерживает прежний кадр до конца fade-out. */
export function useCoverResetTransition(state: CoverState, revision: number, historyRevision = 0) {
  const lastDisplayed = useRef(state);
  const [transition, setTransition] = useState<CoverResetTransition & { historyRevision: number }>(() => ({
    revision, historyRevision, phase: 'idle', outgoing: null, contentKey: 0,
  }));

  if (transition.historyRevision !== historyRevision) {
    setTransition({ ...transition, revision, historyRevision, phase: 'idle', outgoing: null });
  } else if (transition.revision !== revision) {
    setTransition({
      ...transition, revision, phase: 'out', outgoing: lastDisplayed.current,
    });
  }

  const displayed = transition.phase === 'out' ? transition.outgoing ?? state : state;
  useLayoutEffect(() => { lastDisplayed.current = displayed; }, [displayed]);

  const onAnimationEnd = useCallback((event: AnimationEvent<HTMLDivElement>) => {
    // У карточки и вложенных строк свои события; переход переключает только колонка.
    if (!(event.target instanceof Element) || !event.target.classList.contains('cover__update')) return;
    const animation = event.animationName;
    setTransition((previous) => {
      const next = advanceCoverReset(previous, animation);
      return next === previous ? previous : { ...next, historyRevision: previous.historyRevision };
    });
  }, []);

  return { displayed, phase: transition.phase, contentKey: transition.contentKey, onAnimationEnd };
}
