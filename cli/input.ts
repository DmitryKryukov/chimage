import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { buffer } from 'node:stream/consumers';
import { decodeCoverState } from '../src/state/coverSchema';
import { initialCoverState } from '../src/state/initialCover';
import type { CoverState } from '../src/types/cover';
import { typografCover } from '../src/utils/coverTypography';
import { resolveImage } from './images';
import { InputError, ioError, message } from './errors';

type Fields = Record<string, unknown>;
export interface Document {
  input: string;
  state: CoverState;
  imageFile?: string;
  warnings: string[];
}

// decodeCoverState проверяет типы и мигрирует данные. CLI дополнительно различает
// пропущенные поля и намеренно пустые значения в исходном документе.
function checkKeys(raw: Fields, state: CoverState, strict: boolean) {
  const issues: string[] = [];
  const { type } = state;
  function inspect(obj: Fields, path: string, keys: string[], required: string[] = []) {
    for (const key of Object.keys(obj)) {
      if (!keys.includes(key)) issues.push(`${path}${key} — неизвестное поле`);
    }
    for (const key of required) {
      if (!Object.prototype.hasOwnProperty.call(obj, key)) issues.push(`${path}${key} — поле пропущено${strict ? '' : ', используется значение редактора'}`);
    }
  }
  inspect(raw, '', ['type', 'title', 'image', 'list', 'plaintext', 'tagline'], ['type', 'title']);
  for (const section of ['list', 'tagline', 'plaintext'] as const) {
    const data = (raw[section] ?? {}) as Fields;
    const active = type === section;
    if (section === 'plaintext') {
      const keys = ['subheaderEnabled', 'subheader', 'text'];
      const required = strict ? keys : ('paragraphs' in data ? [] : ['text']);
      inspect(data, 'plaintext.', strict ? keys : [...keys, 'paragraphs'], active ? required : []);
      if (!strict && Array.isArray(data.paragraphs)) {
        data.paragraphs.forEach((item, i) => {
          if (item && typeof item === 'object') inspect(item, `plaintext.paragraphs[${i}].`, ['text']);
        });
      }
      continue;
    }
    const legacy = section === 'tagline' && !strict ? ['text', 'captionPrefix', 'captionText'] : [];
    for (const key of legacy) {
      if (key in data && typeof data[key] !== 'string') throw new InputError(`tagline.${key} — ожидается строка`);
    }
    const migrated = legacy.some(key => !!data[key]);
    inspect(data, section + '.', ['items', ...legacy], active && !migrated ? ['items'] : []);
    const keys = section === 'list' ? ['prefix', 'text'] : ['title', 'text'];
    if (Array.isArray(data.items)) data.items.forEach((item, i) => {
      inspect(item, `${section}.items[${i}].`, keys, strict && active ? keys : []);
    });
  }
  const image = (raw.image ?? {}) as Fields;
  const required = ['mode'];
  if (state.image.mode === 'placeholder') required.push('platform');
  else if (!('file' in image)) required.push('src');
  inspect(image, 'image.', ['mode', 'platform', 'src', 'file'], required);
  if (strict && issues.length) throw new InputError(issues.join('. '));
  return issues;
}

function parse(bytes: Buffer) {
  let source: string;
  try {
    source = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new InputError('Ожидается JSON в кодировке UTF-8');
  }
  try {
    return JSON.parse(source) as Fields;
  } catch (error) {
    const found = /position (\d+)/.exec(message(error));
    const pos = found ? Number(found[1]) : source.length;
    const lines = source.slice(0, pos).split('\n');
    throw new InputError(`Невалидный JSON (строка ${lines.length}, столбец ${lines.at(-1)!.length + 1}). Проверьте синтаксис`);
  }
}

export async function readDocument(input: string, strict: boolean, typograf: boolean): Promise<Document> {
  const bytes = await (input === '-' ? buffer(process.stdin) : readFile(input))
    .catch(error => { throw ioError('Не удалось прочитать JSON', input, error); });
  const raw = parse(bytes);
  let state: CoverState;
  try {
    state = decodeCoverState(raw, initialCoverState);
  } catch (error) {
    throw new InputError(message(error));
  }
  const warnings = checkKeys(raw, state, strict);
  const base = input === '-' ? process.cwd() : dirname(resolve(input));
  const { image, file } = await resolveImage(state.image, (raw.image ?? {}) as Fields, base)
    .catch(error => {
      if (error instanceof InputError && !error.message.startsWith('image.')) {
        throw new InputError(`image.${(raw.image as Fields)?.file ? 'file' : 'src'} — ${error.message}`);
      }
      throw error;
    });
  state = { ...state, image };
  return { input, state: typograf ? typografCover(state) : state, imageFile: file, warnings };
}
