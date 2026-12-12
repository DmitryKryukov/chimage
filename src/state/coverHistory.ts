import type { CoverAction, CoverState } from '../types/cover';
import { coverReducer, type CoverEditorState } from './coverReducer';

export const HISTORY_LIMIT = 100;
export const TEXT_GROUP_MS = 750;

export interface CoverHistoryState extends CoverEditorState {
  past: CoverState[];
  future: CoverState[];
  restoreRevision: number;
  group: { key: string; at: number } | null;
}

export type CoverHistoryAction =
  | { type: 'change'; action: CoverAction; at: number }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'break-group' };

export function createCoverHistory(cover: CoverState): CoverHistoryState {
  return { cover, past: [], future: [], resetRevision: 0, restoreRevision: 0, group: null };
}

function sameItems<T extends object>(left: T[], right: T[]): boolean {
  return left === right || (left.length === right.length && left.every((item, index) => {
    const other = right[index];
    return item === other || (Object.keys(item) as (keyof T)[]).every(key => item[key] === other[key]);
  }));
}

/** Сравниваем данные, не сериализуя base64 и не создавая глубоких копий. */
function sameCover(left: CoverState, right: CoverState): boolean {
  return left === right || (
    left.type === right.type && left.title === right.title &&
    left.image.mode === right.image.mode && left.image.src === right.image.src &&
    left.image.platform === right.image.platform &&
    sameItems(left.list.items, right.list.items) &&
    left.plaintext.subheaderEnabled === right.plaintext.subheaderEnabled &&
    left.plaintext.subheader === right.plaintext.subheader &&
    sameItems(left.plaintext.paragraphs, right.plaintext.paragraphs) &&
    sameItems(left.tagline.items, right.tagline.items)
  );
}

function textGroup(action: CoverAction, previous: CoverState, next: CoverState): string | null {
  switch (action.type) {
    case 'set-title': return 'title';
    case 'set-subheader': return 'subheader';
    case 'set-paragraphs': return action.separate ? null : 'plaintext';
    case 'update-list-item': return `list:${action.id}:${Object.keys(action.patch).sort().join(',')}`;
    case 'update-tagline-item': return `tagline:${action.id}:${Object.keys(action.patch).sort().join(',')}`;
    case 'hydrate': return previous.type === next.type ? 'json' : null;
    default: return null;
  }
}

export function coverHistoryReducer(state: CoverHistoryState, event: CoverHistoryAction): CoverHistoryState {
  if (event.type === 'break-group') return state.group ? { ...state, group: null } : state;
  if (event.type === 'undo' || event.type === 'redo') {
    const restoreRevision = state.restoreRevision + 1;
    if (event.type === 'undo') {
      const cover = state.past[state.past.length - 1];
      if (!cover) return { ...state, restoreRevision, group: null };
      return { ...state, cover, past: state.past.slice(0, -1),
        future: [state.cover, ...state.future], restoreRevision, group: null };
    }
    const cover = state.future[0];
    if (!cover) return { ...state, restoreRevision, group: null };
    return { ...state, cover, past: [...state.past, state.cover].slice(-HISTORY_LIMIT),
      future: state.future.slice(1), restoreRevision, group: null };
  }

  const action = event.action;
  const cover = coverReducer(state.cover, action);
  const resetRevision = state.resetRevision + (action.type === 'reset-template-data' ? 1 : 0);
  if (sameCover(state.cover, cover)) {
    return resetRevision === state.resetRevision ? state : { ...state, resetRevision, group: null };
  }
  const key = textGroup(action, state.cover, cover);
  const merge = key !== null && state.group?.key === key &&
    event.at >= state.group.at && event.at - state.group.at <= TEXT_GROUP_MS;
  return {
    ...state, cover, resetRevision,
    past: merge ? state.past : [...state.past, state.cover].slice(-HISTORY_LIMIT),
    future: [], group: key === null ? null : { key, at: event.at },
  };
}
