import type { Bullet, CoverAction, CoverState, TaglineItem } from '../types/cover';
import { initialCoverState } from './initialCover';

function updateById<T extends { id: string }>(items: T[], id: string, patch: Partial<T>): T[] {
  return items.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

export function coverReducer(state: CoverState, action: CoverAction): CoverState {
  switch (action.type) {
    case 'set-cover-type':
      return { ...state, type: action.value };

    case 'set-title':
      return { ...state, title: action.value };

    case 'add-list-item':
      return {
        ...state,
        list: { ...state.list, items: [...state.list.items, action.item] },
      };

    case 'remove-list-item':
      return {
        ...state,
        list: { ...state.list, items: state.list.items.filter((item) => item.id !== action.id) },
      };

    case 'update-list-item':
      return {
        ...state,
        list: {
          ...state.list,
          items: updateById<Bullet>(state.list.items, action.id, action.patch),
        },
      };

    case 'set-subheader-enabled':
      return {
        ...state,
        plaintext: { ...state.plaintext, subheaderEnabled: action.value },
      };

    case 'set-subheader':
      return { ...state, plaintext: { ...state.plaintext, subheader: action.value } };

    case 'set-paragraphs':
      return { ...state, plaintext: { ...state.plaintext, paragraphs: action.value } };

    case 'add-tagline-item': {
      const items: TaglineItem[] = [...state.tagline.items, action.item];
      return { ...state, tagline: { ...state.tagline, items } };
    }

    case 'remove-tagline-item':
      return {
        ...state,
        tagline: {
          ...state.tagline,
          items: state.tagline.items.filter((item) => item.id !== action.id),
        },
      };

    case 'update-tagline-item':
      return {
        ...state,
        tagline: {
          ...state.tagline,
          items: updateById<TaglineItem>(state.tagline.items, action.id, action.patch),
        },
      };

    case 'set-image-mode':
      return { ...state, image: { ...state.image, mode: action.value } };

    case 'set-image-src':
      return {
        ...state,
        image: { ...state.image, src: action.value, mode: action.value === null ? state.image.mode : 'upload' },
      };

    case 'set-platform':
      return { ...state, image: { ...state.image, platform: action.value } };

    case 'reset-template-data': {
      if (action.all) return { ...initialCoverState, type: state.type };
      return {
        ...state,
        title: initialCoverState.title,
        image: initialCoverState.image,
        [state.type]: initialCoverState[state.type],
      };
    }

    case 'hydrate':
      return action.value;

    default:
      return state;
  }
}

export interface CoverEditorState {
  cover: CoverState;
  resetRevision: number;
}

/** Ревизия сброса — состояние представления; в документ и хранилище не входит. */
export function coverEditorReducer(state: CoverEditorState, action: CoverAction): CoverEditorState {
  return {
    cover: coverReducer(state.cover, action),
    resetRevision: state.resetRevision + (action.type === 'reset-template-data' ? 1 : 0),
  };
}
