export type CoverType = 'list' | 'plaintext' | 'tagline';

export type Platform = 'ios' | 'android' | 'web';

export type ImageMode = 'upload' | 'placeholder';

export interface Bullet {
  id: string;
  /** Жирный префикс строки, например «Core:». Может быть пустым. */
  prefix: string;
  text: string;
}

export interface Paragraph {
  id: string;
  /** Переносы строк (Shift+Enter) остаются внутри абзаца. */
  text: string;
}

/** Строка таглайна: жирный заголовок (лид) + текст, например «Core: главное изменение релиза». */
export interface TaglineItem {
  id: string;
  /** Жирный заголовок строки, например «Core:». Может быть пустым. */
  title: string;
  text: string;
}

export interface ListState {
  /** Пункты списка: их может быть сколько угодно (добавление — «Добавить пункт»). */
  items: Bullet[];
}

export interface PlaintextState {
  subheaderEnabled: boolean;
  subheader: string;
  paragraphs: Paragraph[];
}

export interface TaglineState {
  /** Пункты таглайна: их может быть сколько угодно (добавление — «Добавить таглайн»). */
  items: TaglineItem[];
}

export interface ImageState {
  mode: ImageMode;
  /** dataURL загруженной картинки */
  src: string | null;
  platform: Platform;
}

export interface CoverState {
  type: CoverType;
  title: string;
  list: ListState;
  plaintext: PlaintextState;
  tagline: TaglineState;
  image: ImageState;
}

export type CoverAction =
  | { type: 'set-cover-type'; value: CoverType }
  | { type: 'set-title'; value: string }
  | { type: 'add-list-item'; item: Bullet }
  | { type: 'remove-list-item'; id: string }
  | { type: 'update-list-item'; id: string; patch: Partial<Omit<Bullet, 'id'>> }
  | { type: 'set-subheader-enabled'; value: boolean }
  | { type: 'set-subheader'; value: string }
  | { type: 'set-paragraphs'; value: Paragraph[]; separate?: boolean }
  | { type: 'add-tagline-item'; item: TaglineItem }
  | { type: 'remove-tagline-item'; id: string }
  | { type: 'update-tagline-item'; id: string; patch: Partial<Omit<TaglineItem, 'id'>> }
  | { type: 'set-image-mode'; value: ImageMode }
  | { type: 'set-image-src'; value: string | null }
  | { type: 'set-platform'; value: Platform }
  | { type: 'reset-template-data'; all?: boolean }
  | { type: 'import-cover'; value: CoverState }
  | { type: 'hydrate'; value: CoverState };
