import type { CoverState } from '../types/cover';

export interface CoverResetTransition {
  revision: number;
  phase: 'idle' | 'out' | 'in';
  outgoing: CoverState | null;
  contentKey: number;
}

/** Новый снимок подставляется только после полного исчезновения старого. */
export function advanceCoverReset(
  transition: CoverResetTransition,
  animation: string,
): CoverResetTransition {
  if (transition.phase === 'out' && animation === 'cover-reset-out') {
    return { ...transition, phase: 'in', outgoing: null, contentKey: transition.contentKey + 1 };
  }
  if (transition.phase === 'in' && animation === 'cover-reset-in') {
    return { ...transition, phase: 'idle' };
  }
  return transition;
}

/** PNG запрашивает финальный кадр, даже если кнопка нажата во время сброса. */
export function waitForCoverReset(node: HTMLElement): Promise<void> {
  if (!node.hasAttribute('data-reset-phase')) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const observer = new MutationObserver(() => {
      if (node.hasAttribute('data-reset-phase')) return;
      observer.disconnect();
      window.clearTimeout(timeout);
      resolve();
    });
    const timeout = window.setTimeout(() => {
      observer.disconnect();
      reject(new Error('Анимация сброса обложки не завершилась'));
    }, 2000);
    observer.observe(node, { attributes: true, attributeFilter: ['data-reset-phase'] });
  });
}
