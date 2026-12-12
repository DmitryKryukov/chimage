import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initialCoverState } from '../src/state/initialCover';
import { coverEditorReducer, coverReducer } from '../src/state/coverReducer';
import { decodeCoverState } from '../src/state/coverSchema';
import { createCoverAutosave } from '../src/state/coverAutosave';
import { loadCoverState, saveCoverState } from '../src/state/coverStorage';
import { coverToJson, jsonFileToCover, jsonToCover } from '../src/utils/coverJson';
import { coverErrorMessage } from '../src/utils/coverErrors';
import { typografCover } from '../src/utils/coverTypography';
import { typograf } from '../src/utils/typograf';
import {
  PARAGRAPH_BREAK, breakDeletion, paragraphText, parseParagraphs, pastedText, typografParagraph,
} from '../src/utils/plaintext';
import { entityDirection, reconcileCoverEntities, type CoverEntityEntry } from '../src/utils/coverEntities';
import { foldSrc, foldedLabel, readSrc } from '../src/utils/jsonImageFold';
import { cardHoverValues } from '../src/utils/cardHover';
import { coverTiltValues } from '../src/utils/coverTilt';
import { advanceCoverReset, type CoverResetTransition } from '../src/utils/coverReset';
import { createFileDropHandlers } from '../src/utils/fileDrop';
import { createCoverHistory, coverHistoryReducer, HISTORY_LIMIT, TEXT_GROUP_MS } from '../src/state/coverHistory';
import { mapHistoryOffset } from '../src/utils/historySelection';
import { createFrameBatch } from '../src/utils/frameBatch';
import { stepSurface } from '../src/utils/surfaceMotion';
import type { CoverAction } from '../src/types/cover';

const current = initialCoverState;
const json = () => JSON.parse(coverToJson(current));

test('folded JSON parses metadata without serializing or parsing the original image', () => {
  const src = `data:image/png;base64,${'a'.repeat(6 * 1024 * 1024)}`;
  const state = { ...current, image: { ...current.image, src } };
  const draft = coverToJson(state, foldedLabel(src));
  assert.ok(draft.length < 2000);
  assert.equal(draft, foldSrc(coverToJson(state), JSON.stringify(foldedLabel(src))));
  const parse = JSON.parse;
  const stringify = JSON.stringify;
  let parses = 0;
  JSON.parse = ((value: string, ...args: unknown[]) => {
    assert.ok(value.length < 2000, 'must parse only the short draft');
    parses++;
    return Reflect.apply(parse, JSON, [value, ...args]);
  }) as typeof JSON.parse;
  JSON.stringify = (() => { throw new Error('must not reserialize the image'); }) as typeof JSON.stringify;
  let next;
  try { next = jsonToCover(draft.replace(current.title, 'Folded edit'), state, src); }
  finally { JSON.parse = parse; JSON.stringify = stringify; }
  assert.equal(parses, 1);
  assert.equal(next.title, 'Folded edit');
  assert.equal(next.image, state.image);
  assert.equal(next.list.items, state.list.items);
});

test('folded JSON keeps normal image edits and schema validation', () => {
  const src = 'data:image/png;base64,original';
  const state = { ...current, image: { ...current.image, src } };
  const draft = JSON.parse(coverToJson(state, foldedLabel(src)));
  for (const replacement of [null, 'https://example.com/image.png', 'data:image/png;base64,replaced']) {
    draft.image.src = replacement;
    assert.equal(jsonToCover(JSON.stringify(draft), state, src).image.src, replacement);
  }
  draft.image.src = 'data:image/jpeg;base64,…';
  assert.equal(jsonToCover(JSON.stringify(draft), state, src).image, state.image);
  for (const malformed of [null, [], 42]) {
    draft.image = malformed;
    assert.throws(() => jsonToCover(JSON.stringify(draft), state, src), /image.*объектом/);
  }
  assert.throws(() => jsonToCover('{', state, src), /Невалидный JSON/);
});

test('large expanded dataURLs can be read and folded without regexp repetition limits', () => {
  const src = `data:image/png;base64,${'a'.repeat(2 * 1024 * 1024)}`;
  const draft = coverToJson({ ...current, image: { ...current.image, src } });
  assert.equal(readSrc(draft), src);
  const folded = foldSrc(draft, JSON.stringify(foldedLabel(src)));
  assert.equal(readSrc(folded), foldedLabel(src));
  assert.equal(folded, coverToJson(current, foldedLabel(src)));
});

test('image literal scanning handles escaped quotes, backslashes and incomplete drafts', () => {
  for (const src of ['data:image/svg+xml,<svg title="test">', 'path\\', 'path\\"quoted"']) {
    const draft = `{\n  "src": ${JSON.stringify(src)},\n  "unfinished":`;
    assert.equal(readSrc(draft), src);
    assert.equal(foldSrc(draft, '"folded"'), '{\n  "src": "folded",\n  "unfinished":');
  }
  for (const draft of ['{}', '{\n "src": "unfinished', '{\n "src": 42', '{\n "src": "bad\\q"']) {
    assert.equal(readSrc(draft), undefined);
  }
  assert.equal(readSrc('{\n "src": null'), null);
  assert.equal(foldSrc('{\n "src": null', '"folded"'), '{\n "src": null');
});

test('folded JSON history retains original images and row identity through Undo/Redo', () => {
  const src = 'data:image/png;base64,original';
  const state = { ...current, image: { ...current.image, src } };
  const draft = coverToJson(state, foldedLabel(src)).replace(current.title, 'Folded edit');
  let history = createCoverHistory(state);
  history = coverHistoryReducer(history, { type: 'change', at: 1,
    action: { type: 'hydrate', value: jsonToCover(draft, state, src) } });
  const edited = history.cover;
  assert.equal(edited.image, state.image);
  assert.equal(edited.list.items, state.list.items);
  history = coverHistoryReducer(history, { type: 'undo' });
  assert.equal(history.cover, state);
  history = coverHistoryReducer(history, { type: 'redo' });
  assert.equal(history.cover, edited);
});

function frameHarness() {
  let nextId = 0;
  const frames = new Map<number, FrameRequestCallback>();
  const schedule = createFrameBatch(callback => { frames.set(++nextId, callback); return nextId; }, id => frames.delete(id));
  const flush = () => {
    const batch = Array.from(frames.values());
    frames.clear();
    batch.forEach(callback => callback(0));
  };
  return { schedule, frames, flush };
}

test('interactive surfaces share one frame and all geometry reads precede style writes', () => {
  const { schedule, frames, flush } = frameHarness();
  const order: string[] = [];
  schedule(() => { order.push('read-card'); return () => { order.push('write-card'); }; });
  schedule(() => { order.push('read-cover'); return () => { order.push('write-cover'); }; });
  assert.equal(frames.size, 1);
  flush();
  assert.deepEqual(order, ['read-card', 'read-cover', 'write-card', 'write-cover']);
  assert.equal(frames.size, 0);
});

test('frame cancellation works before geometry and between read and write', () => {
  const { schedule, frames, flush } = frameHarness();
  const cancel = schedule(() => { assert.fail('cancelled task ran'); });
  cancel();
  assert.equal(frames.size, 0);
  const order: string[] = [];
  const cancelWrite = schedule(() => { order.push('read'); return () => { assert.fail('cancelled write ran'); }; });
  schedule(() => { cancelWrite(); return () => { order.push('remaining write'); }; });
  flush();
  assert.deepEqual(order, ['read', 'remaining write']);
});

test('work requested during a frame runs on the next frame', () => {
  const { schedule, frames, flush } = frameHarness();
  const order: string[] = [];
  schedule(() => {
    order.push('read');
    schedule(() => { order.push('next read'); });
    return () => { order.push('write'); };
  });
  flush();
  assert.deepEqual(order, ['read', 'write']);
  assert.equal(frames.size, 1);
  flush();
  assert.deepEqual(order, ['read', 'write', 'next read']);
});

test('a failed surface does not prevent other surfaces from finishing the frame', () => {
  const { schedule, flush } = frameHarness();
  let written = false;
  const error = new Error('geometry failed');
  schedule(() => { throw error; });
  schedule(() => () => { written = true; });
  assert.throws(flush, value => value === error);
  assert.equal(written, true);
});

test('Undo/Redo traverses text, images, template changes and full reset as one timeline', () => {
  let history = createCoverHistory(current);
  const snapshots = [current];
  const actions: CoverAction[] = [
    { type: 'set-title', value: 'History title' },
    { type: 'update-list-item', id: current.list.items[0].id, patch: { text: 'Edited bullet' } },
    { type: 'set-image-src', value: 'data:image/png;base64,original' },
    { type: 'set-cover-type', value: 'plaintext' },
    { type: 'set-paragraphs', value: [{ ...current.plaintext.paragraphs[0], text: 'Edited paragraph' }] },
    { type: 'reset-template-data', all: true },
  ];
  actions.forEach((action, index) => {
    history = coverHistoryReducer(history, { type: 'change', action, at: index * 1000 });
    snapshots.push(history.cover);
  });
  for (let index = snapshots.length - 2; index >= 0; index--) {
    history = coverHistoryReducer(history, { type: 'undo' });
    assert.equal(history.cover, snapshots[index]);
  }
  assert.equal(history.resetRevision, 1);
  for (let index = 1; index < snapshots.length; index++) {
    history = coverHistoryReducer(history, { type: 'redo' });
    assert.equal(history.cover, snapshots[index]);
  }
});

test('text bursts are grouped, pauses and editing boundaries create separate steps', () => {
  let history = createCoverHistory(current);
  for (let i = 1; i <= 5; i++) history = coverHistoryReducer(history, {
    type: 'change', action: { type: 'set-title', value: 'x'.repeat(i) }, at: i * 100,
  });
  assert.equal(history.past.length, 1);
  const burst = history.cover;
  history = coverHistoryReducer(history, { type: 'change',
    action: { type: 'set-title', value: 'after pause' }, at: 500 + TEXT_GROUP_MS + 1 });
  assert.equal(history.past.length, 2);
  history = coverHistoryReducer(history, { type: 'undo' });
  assert.equal(history.cover, burst);
  history = coverHistoryReducer(history, { type: 'redo' });
  history = coverHistoryReducer(history, { type: 'break-group' });
  history = coverHistoryReducer(history, { type: 'change',
    action: { type: 'set-title', value: 'new cursor position' }, at: 1400 });
  assert.equal(history.past.length, 3);
});

test('edits to different fields and structural actions never merge', () => {
  let history = createCoverHistory(current);
  const id = current.list.items[0].id;
  const actions: CoverAction[] = [
    { type: 'update-list-item', id, patch: { prefix: 'New:' } },
    { type: 'update-list-item', id, patch: { text: 'Changed' } },
    { type: 'add-list-item', item: { id: 'history-row', prefix: '', text: '' } },
    { type: 'remove-list-item', id: 'history-row' },
  ];
  actions.forEach((action, i) => { history = coverHistoryReducer(history, { type: 'change', action, at: i }); });
  assert.equal(history.past.length, actions.length);
  history = coverHistoryReducer(history, { type: 'undo' });
  assert.equal(history.cover.list.items[history.cover.list.items.length - 1].id, 'history-row');
});

test('editing after Undo clears Redo while no-op changes preserve it', () => {
  let history = createCoverHistory(current);
  history = coverHistoryReducer(history, { type: 'change', action: { type: 'set-title', value: 'A' }, at: 1 });
  history = coverHistoryReducer(history, { type: 'undo' });
  const noop = coverHistoryReducer(history, { type: 'change', action: { type: 'set-title', value: current.title }, at: 2 });
  assert.equal(noop, history);
  assert.equal(noop.future.length, 1);
  history = coverHistoryReducer(history, { type: 'change', action: { type: 'set-title', value: 'B' }, at: 3 });
  assert.equal(history.future.length, 0);
  assert.equal(coverHistoryReducer(history, { type: 'redo' }).cover.title, 'B');
});

test('history is bounded and keeps shared original images instead of copying them', () => {
  const original = { ...current.image, src: `data:image/png;base64,${'a'.repeat(1024 * 1024)}` };
  let history = createCoverHistory({ ...current, image: original });
  for (let i = 0; i < HISTORY_LIMIT + 20; i++) history = coverHistoryReducer(history, {
    type: 'change', action: { type: 'set-title', value: String(i) }, at: i * (TEXT_GROUP_MS + 1),
  });
  assert.equal(history.past.length, HISTORY_LIMIT);
  assert.ok(history.past.every(snapshot => snapshot.image === original));
  assert.equal(history.cover.image, original);
});

test('reset no-op still animates without polluting document history', () => {
  const history = coverHistoryReducer(createCoverHistory(current), {
    type: 'change', action: { type: 'reset-template-data' }, at: 0,
  });
  assert.equal(history.cover, current);
  assert.equal(history.resetRevision, 1);
  assert.equal(history.past.length, 0);
  const undone = coverHistoryReducer(history, { type: 'undo' });
  assert.equal(undone.restoreRevision, 1);
  assert.equal(undone.resetRevision, 1);
});

test('JSON edits retain row IDs and unchanged images through Undo/Redo', () => {
  let history = createCoverHistory(current);
  const draft = json(); draft.list.items[0].text = 'JSON edit';
  history = coverHistoryReducer(history, { type: 'change', action: {
    type: 'hydrate', value: jsonToCover(JSON.stringify(draft), history.cover),
  }, at: 1 });
  const edited = history.cover;
  history = coverHistoryReducer(history, { type: 'undo' });
  assert.equal(history.cover, current);
  history = coverHistoryReducer(history, { type: 'redo' });
  assert.equal(history.cover, edited);
  assert.equal(history.cover.list.items[0].id, current.list.items[0].id);
  assert.equal(history.cover.image, current.image);
});

test('a dropped cover is one undo step even during JSON editing of the same template', () => {
  const edited = { ...current, title: 'In progress' };
  const writing = coverHistoryReducer(createCoverHistory(current), {
    type: 'change', action: { type: 'hydrate', value: edited }, at: 1,
  });
  const imported = jsonFileToCover(JSON.stringify({
    title: 'From file', list: { items: [{ text: 'Replaced' }] }, image: { src: null },
  }), edited);
  assert.equal(imported.plaintext, edited.plaintext);
  assert.equal(imported.image.src, null);
  const change = { type: 'change', action: { type: 'import-cover', value: imported }, at: 2 } as const;
  const loaded = coverHistoryReducer(writing, change);
  assert.equal(loaded.group, null);
  assert.equal(loaded.resetRevision, 1);
  assert.equal(loaded.restoreRevision, 0);
  assert.equal(coverHistoryReducer(loaded, change).past.length, 2);
  const previous = coverHistoryReducer(loaded, { type: 'undo' });
  assert.equal(previous.cover, edited);
  assert.equal(coverHistoryReducer(previous, { type: 'redo' }).cover, imported);
});

test('JSON files use editor migrations and reject unrelated or incomplete image data', () => {
  const legacy = { type: 'tagline', tagline: { text: 'Legacy' }, image: { src: '/assets/meme-sample.png' } };
  const cover = jsonFileToCover(JSON.stringify(legacy), current);
  assert.equal(cover.tagline.items[0].text, 'Legacy');
  assert.equal(cover.image.src, './assets/meme-sample.webp');
  for (const text of ['{', 'null', '[]', '{}', '{"foo":true}', '{"type":"wrong"}',
    '{"plaintext":{"text":42}}', '{"image":{"file":"card.png"}}', '{"image":{"src":"data:image/png;base64,…"}}']) {
    assert.throws(() => jsonFileToCover(text, current), Error);
  }
});

test('editor errors identify the affected field without exposing JSON paths or browser messages', () => {
  const cases = [
    [{ title: null }, 'Введите заголовок текстом'],
    [{ image: { platform: '?' } }, 'Выберите iOS, Android или Web'],
    [{ list: { items: [{}, { text: false }] } }, 'Проверьте пункт 2 в списке'],
    [{ plaintext: { paragraphs: [42] } }, 'Проверьте абзац 1'],
    [{ tagline: { items: [{ title: 1 }] } }, 'Проверьте таглайн 1'],
  ] as const;
  for (const [raw, hint] of cases) {
    for (const read of [jsonToCover, jsonFileToCover]) {
      assert.throws(() => read(JSON.stringify(raw), current), error => coverErrorMessage(error) === hint);
    }
  }
  assert.equal(coverErrorMessage(new Error('Unexpected raw exception')), 'Не удалось открыть JSON');
});

test('file import formats all visible text before display without touching image data', () => {
  const title = '"Привет" - тест...';
  const formatted = '«Привет»\u00a0— тест…';
  const image = { mode: 'upload', src: 'data:image/png;base64,abcd', platform: 'ios' };
  const file = (type: string, section: unknown) =>
    jsonFileToCover(JSON.stringify({ type, title, [type]: section, image }), current);
  const list = file('list', { items: [{ prefix: title, text: title }] });
  assert.equal(list.title, formatted);
  assert.equal(list.list.items[0].prefix, formatted);
  assert.equal(list.list.items[0].text, formatted);
  assert.deepEqual(list.image, image);
  const plain = file('plaintext', { subheaderEnabled: true, subheader: title, text: title + '\nA\n\n' + title });
  assert.equal(plain.plaintext.subheader, formatted);
  assert.deepEqual(plain.plaintext.paragraphs.map(p => p.text), [formatted + '\nA', formatted]);
  const tag = file('tagline', { items: [{ title, text: title }] });
  assert.equal(tag.tagline.items[0].title, formatted);
  assert.equal(tag.tagline.items[0].text, formatted);
});

test('caret mapping follows middle insertions, deletions and multiline replacements', () => {
  assert.equal(mapHistoryOffset('axb', 'ab', 2), 1);
  assert.equal(mapHistoryOffset('ab', 'axb', 1), 2);
  assert.equal(mapHistoryOffset('abcXYZdef', 'abcQdef', 6), 4);
  assert.equal(mapHistoryOffset('abcXYZdef', 'abcQdef', 1), 1);
  assert.equal(mapHistoryOffset('one\ntwo', 'one\nthree', 7), 9);
  assert.equal(mapHistoryOffset('abc', '', 3), 0);
  assert.equal(mapHistoryOffset('same', 'same', 2), 2);
});

test('hyphens are nonbreaking, preserving dashes, ranges and URLs', () => {
  const text = typograf('trimmed-иконки, какие-то хот-фиксы, UI‐компоненты');
  assert.ok(!/[-\u2010]/.test(text));
  assert.match(text, /trimmed\u2011иконки/);
  assert.match(text, /какие\u2011то/);
  assert.match(text, /хот\u2011фиксы/);
  assert.equal(typograf(text), text);
  assert.match(typograf('Текст - продолжение'), /—/);
  assert.equal(typograf('2020–2025'), '2020–2025');
  assert.equal(typograf('https://example.com/hot-fix'), 'https://example.com/hot-fix');
});

test('all default text is already typographed', () => {
  for (const type of ['list', 'plaintext', 'tagline'] as const) {
    const state = { ...current, type };
    assert.deepEqual(typografCover(state), state);
  }
  assert.match(current.list.items[0].text, /trimmed\u2011иконки/);
  assert.match(current.tagline.items[0].text, /хот\u2011фиксы/);
});

test('JSON round trip preserves state references and all entity IDs', () => {
  assert.equal(jsonToCover(coverToJson(current), current), current);
});

test('editing JSON preserves IDs, unchanged rows and inactive sections', () => {
  const draft = json();
  draft.list.items[1].text = 'Новый текст';
  const next = jsonToCover(JSON.stringify(draft), current);
  assert.equal(next.list.items[1].id, current.list.items[1].id);
  assert.equal(next.list.items[0], current.list.items[0]);
  assert.equal(next.plaintext, current.plaintext);
  assert.equal(next.tagline, current.tagline);
  assert.equal(next.image, current.image);
});

test('JSON deletion and reorder retain identities of surviving rows', () => {
  const draft = json();
  draft.list.items.splice(0, 1);
  draft.list.items.reverse();
  const next = jsonToCover(JSON.stringify(draft), current);
  assert.deepEqual(next.list.items.map(({ id }) => id), current.list.items.slice(1).reverse().map(({ id }) => id));
});

test('inserting a row reserves IDs of unchanged following rows', () => {
  const draft = json();
  draft.list.items.splice(1, 0, { prefix: '', text: 'Вставленная строка' });
  const next = jsonToCover(JSON.stringify(draft), current);
  assert.equal(next.list.items[2], current.list.items[1]);
  assert.ok(!current.list.items.some(({ id }) => id === next.list.items[1].id));
});

test('duplicate rows receive distinct IDs and remain stable on reparse', () => {
  const next = decodeCoverState({ list: { items: [{ text: 'Одинаково' }, { text: 'Одинаково' }] } }, current);
  assert.equal(new Set(next.list.items.map(({ id }) => id)).size, 2);
  assert.equal(jsonToCover(coverToJson(next), next), next);
});

test('explicit empty arrays are valid for every text construction', () => {
  const next = decodeCoverState({ list: { items: [] }, plaintext: { paragraphs: [] }, tagline: { items: [] } }, current);
  assert.deepEqual(next.list.items, []);
  assert.deepEqual(next.plaintext.paragraphs, []);
  assert.deepEqual(next.tagline.items, []);
});

test('legacy tagline is migrated without losing the large text', () => {
  const next = decodeCoverState({ tagline: { text: 'Большой текст', captionPrefix: 'Core:', captionText: 'Подпись' } }, current);
  assert.equal(next.tagline.items[0].title, 'Core:');
  assert.equal(next.tagline.items[0].text, 'Большой текст');
});

test('invalid data is rejected before hydrating the editor', () => {
  for (const raw of [null, [], { type: 'unknown' }, { title: 42 }, { list: { items: [null] } }, { image: { mode: 'broken' } }]) {
    assert.throws(() => decodeCoverState(raw, current));
  }
  assert.throws(() => jsonToCover('{', current), /Невалидный JSON/);
});

test('typography changes text only and retains IDs, inactive data and image URLs', () => {
  const source = decodeCoverState({ title: 'Релиз "Васаби" - тест...', list: { items: [{ prefix: '"Core":', text: 'Текст в  "кавычках"...' }] } }, current);
  const next = typografCover(source);
  assert.match(next.title, /«Васаби».*—.*…/);
  assert.equal(next.list.items[0].prefix, '«Core»:');
  assert.match(next.list.items[0].text, /«кавычках»…/);
  assert.equal(next.list.items[0].id, source.list.items[0].id);
  assert.equal(next.image, source.image);
  assert.equal(next.plaintext, source.plaintext);
  assert.equal(next.tagline, source.tagline);
  assert.deepEqual(typografCover(next), next);
});

test('typography covers paragraphs, subheader and tagline titles', () => {
  const plain = typografCover(decodeCoverState({ type: 'plaintext', plaintext: { subheader: '"Лид"', paragraphs: [{ text: 'Текст...' }] } }, current));
  assert.equal(plain.plaintext.subheader, '«Лид»');
  assert.equal(plain.plaintext.paragraphs[0].text, 'Текст…');
  const tagline = typografCover(decodeCoverState({ type: 'tagline', tagline: { items: [{ title: '"Лид"', text: 'Текст...' }] } }, current));
  assert.equal(tagline.tagline.items[0].title, '«Лид»');
  assert.equal(tagline.tagline.items[0].text, 'Текст…');
});

test('plain text paste accepts different line endings and skips extra paragraph spacing', () => {
  const text = pastedText('Первый\r\nВторой\n \t\nТретий\rПоследний\u2028строка\u2029Конец');
  const paragraphs = parseParagraphs(text, []);
  assert.deepEqual(paragraphs.map(item => item.text),
    ['Первый', 'Второй', 'Третий', 'Последний\nстрока', 'Конец']);
  assert.equal(paragraphText(paragraphs), text);
});

test('plaintext JSON exposes one text string and reads older paragraph arrays', () => {
  const legacy = jsonToCover(JSON.stringify({ type: 'plaintext', plaintext: {
    subheaderEnabled: true, subheader: 'Лид', paragraphs: [{ text: 'Раз\nдва' }, { text: 'Три' }],
  } }), current);
  const draft = JSON.parse(coverToJson(legacy));
  assert.deepEqual(draft.plaintext, {
    subheaderEnabled: true, subheader: 'Лид', text: 'Раз\nдва\n\nТри',
  });
  assert.equal(jsonToCover(coverToJson(legacy), legacy), legacy);
  draft.plaintext.text = 'Раз\r\nдва\r\n\r\nНовый\r\n\r\nТри';
  const { paragraphs } = jsonToCover(JSON.stringify(draft), legacy).plaintext;
  assert.deepEqual(paragraphs.map(item => item.text), ['Раз\nдва', 'Новый', 'Три']);
  assert.equal(paragraphs[0], legacy.plaintext.paragraphs[0]);
  assert.equal(paragraphs[2], legacy.plaintext.paragraphs[1]);
  assert.throws(() => jsonToCover('{"plaintext":{"text":5}}', legacy), /plaintext\.text/);
  assert.equal(paragraphText(jsonToCover('{"plaintext":{"text":""}}', legacy).plaintext.paragraphs), '');
});

test('JSON distinguishes consecutive soft breaks, empty paragraphs and neighboring breaks', () => {
  const texts = ['Начало\n', '\nпродолжение', '', '\n\n', 'Конец\n\n\n', '\\n'];
  const state = decodeCoverState({ type: 'plaintext', plaintext: {
    paragraphs: texts.map(text => ({ text })),
  } }, current);
  const draft = coverToJson(state);
  assert.ok(!draft.includes('\u2028'));
  assert.deepEqual(jsonToCover(draft, current).plaintext.paragraphs.map(item => item.text), texts);
});

test('paragraphs and soft breaks round-trip independently through typing, typography and JSON', () => {
  const source = decodeCoverState({ type: 'plaintext', plaintext: {
    paragraphs: [{ text: 'Один\nдва' }, { text: 'Три' }],
  } }, current);
  const original = source.plaintext.paragraphs;
  const text = paragraphText(original);
  assert.equal(text, 'Один\nдва' + PARAGRAPH_BREAK + 'Три');
  const edited = parseParagraphs(text + '...', original);
  assert.equal(edited[0], original[0]);
  assert.equal(edited[1].id, original[1].id);
  const split = parseParagraphs(paragraphText(edited) + PARAGRAPH_BREAK + '\n\n', edited);
  assert.equal(split[1], edited[1]);
  const state = typografCover(coverReducer(source, { type: 'set-paragraphs', value: split }));
  const roundTrip = jsonToCover(coverToJson(state), current);
  assert.deepEqual(roundTrip.plaintext.paragraphs.map(item => item.text), ['Один\nдва', 'Три…', '\n\n']);
  assert.equal(typografParagraph('\n"Лид"...\n\n\n'), '\n«Лид»…\n\n\n');
});

test('joining paragraphs keeps a neighboring soft break in place in either direction', () => {
  const text = 'abc\n' + PARAGRAPH_BREAK + 'xyz';
  for (const backward of [true, false]) {
    const caret = backward ? 5 : 4;
    const range = breakDeletion(text, { start: caret, end: caret }, backward)!;
    assert.equal(text.slice(0, range.start) + text.slice(range.end), 'abc\nxyz');
  }
  assert.deepEqual(breakDeletion(text, { start: 4, end: 4 }, true), { start: 3, end: 4 });
  assert.deepEqual(breakDeletion(text, { start: 2, end: 6 }, false), { start: 2, end: 6 });
  assert.equal(breakDeletion(text, { start: 2, end: 2 }, true), undefined);
});

test('paragraph breaks and a multi-paragraph paste have independent undo steps', () => {
  let history = createCoverHistory({ ...current, type: 'plaintext' });
  const change = (text: string, separate = false) => {
    const value = parseParagraphs(text, history.cover.plaintext.paragraphs);
    history = coverHistoryReducer(history, { type: 'change', at: 100,
      action: { type: 'set-paragraphs', value, separate } });
  };
  change('a');
  change('ab');
  change('ab' + PARAGRAPH_BREAK, true);
  change('ab' + PARAGRAPH_BREAK + 'c');
  change(pastedText('x\ny\nz'), true);
  assert.equal(history.past.length, 4);
  for (const expected of [['ab', 'c'], ['ab', ''], ['ab']]) {
    history = coverHistoryReducer(history, { type: 'undo' });
    assert.deepEqual(history.cover.plaintext.paragraphs.map(item => item.text), expected);
  }
});

const rows = ['a', 'b', 'c'].map((id) => ({ id, text: id }));
const entries = (): CoverEntityEntry<typeof rows[number]>[] => rows.map((item) => ({
  id: item.id, item, leaving: false, leaveDirection: 'none', enterDirection: 'none', added: false,
}));

test('top, middle and bottom deletions keep their position and direction', () => {
  for (const [index, direction] of ['up', 'none', 'down'].entries()) {
    const next = reconcileCoverEntities(entries(), rows.filter((_, i) => i !== index));
    assert.deepEqual(next.map(({ id }) => id), ['a', 'b', 'c']);
    assert.equal(next[index].leaving, true);
    assert.equal(next[index].leaveDirection, direction);
  }
  assert.equal(entityDirection(0, 1), 'none');
});

test('exit snapshot includes the latest edit', () => {
  const edited = reconcileCoverEntities(entries(), rows.map((item) => item.id === 'b' ? { ...item, text: 'Изменено' } : item));
  const next = reconcileCoverEntities(edited, [rows[0], rows[2]]);
  assert.equal(next[1].item.text, 'Изменено');
});

test('simultaneous and rapid removals preserve ghost ordering and direction', () => {
  const first = reconcileCoverEntities(entries(), [rows[0], rows[2]]);
  const next = reconcileCoverEntities(first, [rows[2]]);
  assert.deepEqual(next.map(({ id }) => id), ['a', 'b', 'c']);
  assert.equal(next[0].leaveDirection, 'up');
  assert.equal(next[1].leaveDirection, 'none');
  const all = reconcileCoverEntities(entries(), []);
  assert.deepEqual(all.map(({ leaveDirection }) => leaveDirection), ['up', 'none', 'down']);
});

test('reviving a leaving entity cancels its exit and keeps fresh text', () => {
  const leaving = reconcileCoverEntities(entries(), [rows[0], rows[2]]);
  const restored = reconcileCoverEntities(leaving, rows);
  assert.equal(restored[1].leaving, false);
  assert.equal(restored.length, 3);
});

test('insertions enter according to their position', () => {
  for (const [index, expected] of ['up', 'none', 'down'].entries()) {
    const incoming = rows.slice();
    incoming.splice(index === 2 ? 3 : index, 0, { id: 'new', text: 'new' });
    const entry = reconcileCoverEntities(entries(), incoming).find(({ id }) => id === 'new');
    assert.equal(entry?.added, true);
    assert.equal(entry?.enterDirection, expected);
  }
});

test('folding dataURL changes the displayed literal without losing its source', () => {
  const src = 'data:image/png;base64,aGVsbG8=';
  const document = coverToJson({ ...current, image: { ...current.image, src } });
  const literal = JSON.stringify(foldedLabel(src));
  const folded = foldSrc(document, literal);
  assert.equal(readSrc(folded), 'data:image/png;base64,…');
  assert.equal(folded.replace(literal, JSON.stringify(src)), document);
});

test('autosave combines only overlapping text edits and flushes the final draft once', async () => {
  const writes: string[] = [];
  const finish: Array<() => void> = [];
  const autosave = createCoverAutosave(state => {
    writes.push(state.title);
    return new Promise<void>(resolve => finish.push(resolve));
  });
  for (const title of ['a', 'ab', 'abc']) autosave.save({ ...current, title }, true);
  assert.deepEqual(writes, ['a']);
  finish.shift()!();
  await Promise.resolve();
  assert.deepEqual(writes, ['a', 'abc']);

  const last = { ...current, title: 'abcd' };
  autosave.save(last, true);
  autosave.flush();
  autosave.flush();
  autosave.save(last, false);
  assert.deepEqual(writes, ['a', 'abc', 'abcd']);
  finish.forEach(resolve => resolve());
  await Promise.resolve();
  autosave.save({ ...current, title: 'abcde' }, true);
  assert.deepEqual(writes, ['a', 'abc', 'abcd', 'abcde']);
  finish.at(-1)!();
});

test('image, template and history changes supersede queued typing immediately', async () => {
  const writes: typeof current[] = [];
  const autosave = createCoverAutosave(async state => { writes.push(state); });
  const text = { ...current, title: 'Edited' };
  const image = { ...text, image: { ...text.image, src: 'data:image/png;base64,a' } };
  const template = { ...image, type: 'plaintext' as const };
  autosave.save(current, false);
  autosave.save(text, true);
  autosave.save(image, true);
  autosave.save(template, true);
  autosave.save({ ...template, title: 'Discard' }, true);
  autosave.save(current, false);
  assert.deepEqual(writes, [current, image, template, current]);
  await Promise.resolve();
  assert.equal(writes.length, 4);
});

test('storage validates, migrates and recovers from corrupted or unavailable data', async () => {
  const stored = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => { stored.set(key, value); },
    removeItem: (key: string) => { stored.delete(key); },
  } });
  try {
    assert.equal(await loadCoverState(), current);
    await saveCoverState(current);
    assert.equal(await loadCoverState(), current);
    stored.set('chimage-editor-cover-v1', '{"title":42}');
    assert.equal(await loadCoverState(), current);
    stored.set('chimage-editor-cover-v1', 'broken');
    assert.equal(await loadCoverState(), current);
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw Error('Unavailable'); } });
    assert.equal(await loadCoverState(), current);
    await assert.doesNotReject(async () => { await saveCoverState(current); });
  } finally { delete globalThis.localStorage; }
});

test('adding an entity is deterministic for the same reducer action', () => {
  const action = { type: 'add-list-item' as const, item: { id: 'new', prefix: '', text: '' } };
  assert.deepEqual(coverReducer(current, action), coverReducer(current, action));
  assert.equal(coverReducer(current, action).list.items.at(-1)?.id, 'new');
});


test('uploaded images keep full tilt without parallax; placeholders have greater depth', () => {
  const uploaded = cardHoverValues(1, -1, false);
  assert.equal(uploaded['--tilt-x'], '22deg');
  assert.equal(uploaded['--tilt-y'], '22deg');
  assert.equal(uploaded['--depth-x'], '0px');
  assert.equal(uploaded['--depth-y'], '0px');
  const placeholder = cardHoverValues(1, -1, true);
  assert.equal(placeholder['--tilt-x'], uploaded['--tilt-x']);
  assert.equal(placeholder['--depth-x'], '-48px');
  assert.equal(placeholder['--depth-y'], '48px');
});

test('foil reflections move in opposite directions and stay inside the texture', () => {
  const center = cardHoverValues(0, 0, false);
  assert.equal(center['--foil-energy'], '0');
  for (const x of [-1, -0.5, 0, 0.5, 1]) {
    for (const y of [-1, -0.5, 0, 0.5, 1]) {
      const values = cardHoverValues(x, y, false);
      const main = parseFloat(values['--foil-x']) - 50;
      const cross = parseFloat(values['--foil-cross-x']) - 50;
      assert.ok(main * cross <= 0);
      for (const key of ['--foil-x', '--foil-y', '--foil-cross-x', '--foil-cross-y'] as const) {
        assert.ok(parseFloat(values[key]) > 0 && parseFloat(values[key]) < 100);
      }
      assert.ok(Number(values['--foil-energy']) >= 0 && Number(values['--foil-energy']) <= 1);
    }
  }
});

test('surface motion is time-based and converges exactly with no idle frames', () => {
  const rest = { x: 0, y: 0, presence: 0 };
  const corner = { x: 1, y: -1, presence: 1 };
  const sixty = stepSurface(rest, corner, 1000 / 60);
  const fast = stepSurface(stepSurface(rest, corner, 1000 / 120), corner, 1000 / 120);
  assert.ok(Math.abs(sixty.x - fast.x) < 1e-10);
  assert.ok(sixty.x > 0 && sixty.x < 1);
  let current = sixty;
  for (let i = 0; i < 20; i++) current = stepSurface(current, corner, 1000 / 60);
  assert.equal(current, corner);
  for (let i = 0; i < 20; i++) current = stepSurface(current, rest, 1000 / 60);
  assert.equal(current, rest);
  assert.equal(cardHoverValues(current.x, current.y, true, current.presence)['--placeholder-bg-zoom'], '1');
});

test('reversing the pointer mid-return keeps the logo and background inside the card', () => {
  const rest = { x: 0, y: 0, presence: 0 };
  const corner = { x: 1, y: -1, presence: 1 };
  const halfway = stepSurface(corner, rest, 32);
  const reverse = stepSurface(halfway, { x: -1, y: 1, presence: 1 }, 8);
  assert.ok(reverse.x < halfway.x && reverse.x > -1);
  assert.ok(Math.abs(reverse.x) <= reverse.presence);
  assert.ok(Math.abs(reverse.y) <= reverse.presence);
  const style = cardHoverValues(reverse.x, reverse.y, true, reverse.presence);
  assert.ok((Number(style['--placeholder-bg-zoom']) - 1) * 320 >= Math.abs(parseFloat(style['--depth-x'])));
});

test('whole-cover tilt returns to zero and remains subtle at every edge', () => {
  assert.equal(coverTiltValues(0, 0).transform, 'rotateX(0deg) rotateY(0deg)');
  assert.equal(coverTiltValues(1, -1).transform, 'rotateX(1.6deg) rotateY(1.6deg)');
  assert.equal(coverTiltValues(-1, 1).transform, 'rotateX(-1.6deg) rotateY(-1.6deg)');
  assert.equal(coverTiltValues(0.5, 0.25).transform, 'rotateX(-0.4deg) rotateY(0.8deg)');
});

const editedCover = () => decodeCoverState({
  title: 'Изменённый заголовок',
  list: { items: [{ prefix: 'X:', text: 'Изменённый буллит' }] },
  plaintext: { subheaderEnabled: true, subheader: 'Изменено', paragraphs: [{ text: 'Изменённый абзац' }] },
  tagline: { items: [{ title: 'X:', text: 'Изменённый таглайн' }] },
  image: { mode: 'placeholder', platform: 'ios', src: 'custom-image' },
}, current);

test('ordinary reset restores title, image and active template, retaining inactive data', () => {
  for (const type of ['list', 'plaintext', 'tagline'] as const) {
    const state = { ...editedCover(), type };
    const next = coverReducer(state, { type: 'reset-template-data' });
    assert.equal(next.title, current.title);
    assert.equal(next.image, current.image);
    assert.equal(next.type, type);
    for (const section of ['list', 'plaintext', 'tagline'] as const) {
      assert.equal(next[section], section === type ? current[section] : state[section]);
    }
  }
});

test('Command reset restores all templates and retains the selected template', () => {
  for (const type of ['list', 'plaintext', 'tagline'] as const) {
    const next = coverReducer({ ...editedCover(), type }, { type: 'reset-template-data', all: true });
    assert.deepEqual(next, { ...current, type });
  }
});

test('reset revision changes even when resetting default data and is absent from persisted state', () => {
  const initial = { cover: current, resetRevision: 0 };
  const reset = coverEditorReducer(initial, { type: 'reset-template-data' });
  assert.equal(reset.resetRevision, 1);
  assert.equal(coverEditorReducer(reset, { type: 'reset-template-data', all: true }).resetRevision, 2);
  assert.equal(coverEditorReducer(reset, { type: 'set-title', value: 'New' }).resetRevision, 1);
  assert.ok(!('resetRevision' in reset.cover));
});

test('reset content swaps only after fade-out and ignores nested or stale animation events', () => {
  const out: CoverResetTransition = { revision: 1, phase: 'out', outgoing: editedCover(), contentKey: 0 };
  assert.equal(advanceCoverReset(out, 'cover-entity-leave-space'), out);
  assert.equal(advanceCoverReset(out, 'cover-reset-in'), out);
  const incoming = advanceCoverReset(out, 'cover-reset-out');
  assert.equal(incoming.phase, 'in');
  assert.equal(incoming.outgoing, null);
  assert.equal(incoming.contentKey, 1);
  assert.equal(advanceCoverReset(incoming, 'cover-reset-out'), incoming);
  const done = advanceCoverReset(incoming, 'cover-reset-in');
  assert.equal(done.phase, 'idle');
  assert.equal(done.contentKey, 1);
});

test('importing a picture atomically switches to upload mode without changing platform', () => {
  const state = editedCover();
  const next = coverReducer(state, { type: 'set-image-src', value: 'data:image/png;base64,new' });
  assert.equal(next.image.mode, 'upload');
  assert.equal(next.image.platform, 'ios');
  assert.equal(next.image.src, 'data:image/png;base64,new');
  assert.equal(next.list, state.list);
  const cleared = coverReducer(state, { type: 'set-image-src', value: null });
  assert.equal(cleared.image.mode, 'placeholder');
});

function dragEvent(files: { type: string; name?: string }[] = [], types = ['Files']) {
  const event = new Event('drop', { cancelable: true });
  Object.defineProperty(event, 'dataTransfer', { value: { files, types, dropEffect: 'none' } });
  return event as DragEvent;
}

test('global drop imports the first picture from mixed files and prevents browser navigation', () => {
  const received: File[] = [];
  const handlers = createFileDropHandlers((file) => received.push(file));
  const event = dragEvent([{ type: 'text/plain' }, { type: 'image/png' }, { type: 'image/jpeg' }]);
  handlers.onDrop(event);
  assert.equal(event.defaultPrevented, true);
  assert.deepEqual(received, [event.dataTransfer!.files[1]]);
});

test('JSON drops work by extension or MIME and select a single supported file', () => {
  const received: File[] = [];
  const handlers = createFileDropHandlers(file => received.push(file));
  for (const file of [{ name: 'Cover.JSON', type: '' }, { name: 'release', type: 'application/json' }]) {
    const event = dragEvent([{ type: 'text/plain' }, file, { type: 'image/png' }]);
    handlers.onDrop(event);
    assert.ok(event.defaultPrevented);
    assert.equal(received.pop(), file);
    assert.equal(received.length, 0);
  }
});

test('global drop avoids duplicate uploads in the local zone and ignores text drags', () => {
  const received: File[] = [];
  const handlers = createFileDropHandlers((file) => received.push(file));
  const localDrop = dragEvent([{ type: 'image/png' }]);
  localDrop.preventDefault();
  handlers.onDrop(localDrop);
  const textDrag = dragEvent([], ['text/plain']);
  handlers.onDragOver(textDrag);
  handlers.onDrop(textDrag);
  assert.equal(received.length, 0);
  assert.equal(textDrag.defaultPrevented, false);
  const invalidFile = dragEvent([{ type: 'text/plain' }]);
  handlers.onDrop(invalidFile);
  assert.equal(invalidFile.defaultPrevented, true);
  assert.equal(received.length, 0);
  const fileDrag = dragEvent();
  handlers.onDragOver(fileDrag);
  assert.equal(fileDrag.defaultPrevented, true);
  assert.equal(fileDrag.dataTransfer!.dropEffect, 'copy');
});
