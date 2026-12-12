import type { CoverState } from '../types/cover';
import { typografParagraph } from './plaintext';
import { typograf } from './typograf';

/** Только пользовательский текст активной конструкции; URL и схема неизменны. */
export function typografCover(state: CoverState): CoverState {
  const next = { ...state, title: typograf(state.title) };
  switch (state.type) {
    case 'list':
      next.list = { items: state.list.items.map((item) => ({
        ...item, prefix: typograf(item.prefix), text: typograf(item.text),
      })) };
      break;
    case 'plaintext':
      next.plaintext = {
        ...state.plaintext,
        subheader: typograf(state.plaintext.subheader),
        paragraphs: state.plaintext.paragraphs.map((item) => ({ ...item, text: typografParagraph(item.text) })),
      };
      break;
    case 'tagline':
      next.tagline = { items: state.tagline.items.map((item) => ({
        ...item, title: typograf(item.title), text: typograf(item.text),
      })) };
  }
  return next;
}
