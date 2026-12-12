import type {
  Bullet,
  CoverState,
  CoverType,
  ImageMode,
  Paragraph,
  Platform,
  TaglineItem,
} from '../types/cover';
import { reconcileItems } from './reconcileItems';
import { decodeTagline } from '../utils/taglineItems';
import { paragraphsFromJsonText } from '../utils/plaintext';
import { normalizeImageSrc } from '../utils/image';
import { fieldError } from '../utils/coverErrors';

const COVER_TYPES: CoverType[] = ['list', 'plaintext', 'tagline'];
const IMAGE_MODES: ImageMode[] = ['upload', 'placeholder'];
const PLATFORMS: Platform[] = ['ios', 'android', 'web'];

type Raw = Record<string, unknown>;

function asRecord(value: unknown, path: string): Raw {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw fieldError(path, 'должен быть объектом');
  }
  return value as Raw;
}

function asString(value: unknown, path: string): string {
  if (typeof value !== 'string') throw fieldError(path, 'должен быть строкой');
  return value;
}

function asNullableString(value: unknown, path: string): string | null {
  if (value === null) return null;
  return asString(value, path);
}

function asBool(value: unknown, path: string): boolean {
  if (typeof value !== 'boolean') throw fieldError(path, 'должен быть true или false');
  return value;
}

function asEnum<T extends string>(value: unknown, path: string, allowed: T[]): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw fieldError(path, `— одно из: ${allowed.join(', ')}`);
  }
  return value as T;
}

function asArray(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) throw fieldError(path, 'должен быть массивом');
  return value;
}

/** Сохраняем ссылки неизменившихся слайсов для подписчиков контекста. */
function reuse<T extends object>(current: T, next: T): T {
  return (Object.keys(next) as (keyof T)[]).every((key) => current[key] === next[key]) ? current : next;
}

/** Строгая схема и миграция данных для всех внешних источников. */
export function decodeCoverState(raw: unknown, current: CoverState): CoverState {
  const root = asRecord(raw, 'конфиг');

  const type =
    root.type === undefined ? current.type : asEnum(root.type, 'type', COVER_TYPES);
  const title =
    root.title === undefined ? current.title : asString(root.title, 'title');

  const listRoot = root.list === undefined ? {} : asRecord(root.list, 'list');
  const items = listRoot.items === undefined ? current.list.items : reconcileItems<Bullet>(
    asArray(listRoot.items, 'list.items').map((entry, index) => {
      const item = asRecord(entry, `list.items[${index}]`);
      return {
        prefix: item.prefix === undefined ? '' : asString(item.prefix, `list.items[${index}].prefix`),
        text: item.text === undefined ? '' : asString(item.text, `list.items[${index}].text`),
      };
    }), current.list.items, 'bullet',
  );

  const plainRoot = root.plaintext === undefined ? {} : asRecord(root.plaintext, 'plaintext');
  let paragraphs = current.plaintext.paragraphs;
  if (plainRoot.text !== undefined) {
    paragraphs = paragraphsFromJsonText(asString(plainRoot.text, 'plaintext.text'), paragraphs);
  } else if (plainRoot.paragraphs !== undefined) {
    // Старые JSON-конфиги и сохранённые черновики содержат массив абзацев.
    const items = asArray(plainRoot.paragraphs, 'plaintext.paragraphs').map((entry, index) => {
      const item = asRecord(entry, `plaintext.paragraphs[${index}]`);
      return { text: item.text === undefined ? '' : asString(item.text, `plaintext.paragraphs[${index}].text`) };
    });
    paragraphs = reconcileItems<Paragraph>(items, paragraphs, 'para');
  }

  const tagRoot = root.tagline === undefined ? {} : asRecord(root.tagline, 'tagline');
  // Новая форма — {items: [{title, text}]}; старая ({text, captionPrefix,
  // captionText}) понимается через миграцию — см. decodeTagline.
  const tagItemsRaw = tagRoot.items === undefined ? null : asArray(tagRoot.items, 'tagline.items');
  const tagItems: TaglineItem[] = tagItemsRaw
    ? reconcileItems<TaglineItem>(tagItemsRaw.map((entry, index) => {
        const item = asRecord(entry, `tagline.items[${index}]`);
        return {
          title: item.title === undefined ? '' : asString(item.title, `tagline.items[${index}].title`),
          text: item.text === undefined ? '' : asString(item.text, `tagline.items[${index}].text`),
        };
      }), current.tagline.items, 'tagline')
    : decodeTagline(tagRoot, current.tagline.items);
  const imageRoot = root.image === undefined ? {} : asRecord(root.image, 'image');

  return reuse(current, {
    type,
    title,
    list: items === current.list.items ? current.list : { items },
    plaintext: reuse(current.plaintext, {
      subheaderEnabled:
        plainRoot.subheaderEnabled === undefined
          ? current.plaintext.subheaderEnabled
          : asBool(plainRoot.subheaderEnabled, 'plaintext.subheaderEnabled'),
      subheader:
        plainRoot.subheader === undefined
          ? current.plaintext.subheader
          : asString(plainRoot.subheader, 'plaintext.subheader'),
      paragraphs,
    }),
    tagline: tagItems === current.tagline.items ? current.tagline : { items: tagItems },
    image: reuse(current.image, {
      mode:
        imageRoot.mode === undefined
          ? current.image.mode
          : asEnum(imageRoot.mode, 'image.mode', IMAGE_MODES),
      src:
        imageRoot.src === undefined
          ? current.image.src
          : normalizeImageSrc(asNullableString(imageRoot.src, 'image.src')),
      platform:
        imageRoot.platform === undefined
          ? current.image.platform
          : asEnum(imageRoot.platform, 'image.platform', PLATFORMS),
    }),
  });
}
