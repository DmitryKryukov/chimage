import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { webcrypto } from 'node:crypto';
import test from 'node:test';
import ts from 'typescript';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);

// Используем установленный TypeScript, без отдельного раннера и записи JS.
function modules() {
  const cache = new Map();
  function load(file) {
    const full = path.resolve(root, file);
    if (cache.has(full)) return cache.get(full).exports;
    const module = { exports: {} };
    cache.set(full, module);
    const { outputText } = ts.transpileModule(readFileSync(full, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2021 },
    });
    new Function('require', 'module', 'exports', outputText)(
      name => {
        if (!name.startsWith('.')) return require(name);
        const target = path.resolve(path.dirname(full), name);
        return load(existsSync(`${target}.ts`) ? `${target}.ts` : path.join(target, 'index.ts'));
      },
      module, module.exports,
    );
    return module.exports;
  }
  return load;
}

class MemoryStorage {
  values = new Map();
  writes = [];
  failMetadata = false;
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) {
    if (this.failMetadata && key === 'chimage-editor-cover-v1') throw new Error('Quota exceeded');
    this.values.set(key, value);
    this.writes.push(key);
  }
  removeItem(key) { this.values.delete(key); }
}

test('the intro plays once across tabs and does not touch the draft', () => {
  const { takeFirstVisit } = modules()('src/utils/editorIntro.ts');
  const localStorage = new MemoryStorage();
  localStorage.setItem('chimage-editor-cover-v1', 'draft');
  const tab = { localStorage, sessionStorage: new MemoryStorage() };
  assert.equal(takeFirstVisit(tab), true);
  assert.equal(takeFirstVisit(tab), false);
  assert.equal(localStorage.getItem('chimage-editor-cover-v1'), 'draft');
  localStorage.removeItem('chimage-editor-cover-v1');
  assert.equal(takeFirstVisit({ localStorage, sessionStorage: new MemoryStorage() }), false);
  assert.deepEqual(tab.sessionStorage.writes, []);
});

test('the intro falls back to the tab and skips playback when storage is blocked', () => {
  const { takeFirstVisit } = modules()('src/utils/editorIntro.ts');
  const tab = {
    get localStorage() { throw new Error('Blocked'); },
    sessionStorage: new MemoryStorage(),
  };
  assert.equal(takeFirstVisit(tab), true);
  assert.equal(takeFirstVisit(tab), false);
  tab.sessionStorage.setItem = () => { throw new Error('Quota exceeded'); };
  tab.sessionStorage.values.clear();
  assert.equal(takeFirstVisit(tab), false);
});

function fallbackStorage(t) {
  const storage = new MemoryStorage();
  for (const [key, value] of Object.entries({
    localStorage: storage,
    indexedDB: { open() { throw new Error('IndexedDB unavailable'); } },
    crypto: webcrypto,
  })) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    });
  }
  return storage;
}

test('JSON round trips and title edits preserve row identities in all templates', () => {
  const load = modules();
  const { initialCoverState } = load('src/state/initialCover.ts');
  const { coverToJson, jsonToCover } = load('src/utils/coverJson.ts');
  for (const type of ['list', 'plaintext', 'tagline']) {
    const state = { ...initialCoverState, type };
    assert.equal(jsonToCover(coverToJson(state), state), state);
    const json = JSON.parse(coverToJson(state));
    json.title += '!';
    const next = jsonToCover(JSON.stringify(json), state);
    for (const section of ['list', 'plaintext', 'tagline', 'image']) {
      assert.equal(next[section], state[section]);
    }
  }
});

test('row edits, insertions, deletions and reordering retain surviving IDs', () => {
  const load = modules();
  const { reconcileItems } = load('src/state/reconcileItems.ts');
  const current = [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }, { id: 'c', text: 'C' }];
  const edit = reconcileItems([{ text: 'A' }, { text: 'edited' }, { text: 'C' }], current, 'row');
  assert.deepEqual(edit.map(item => item.id), ['a', 'b', 'c']);
  assert.equal(edit[0], current[0]);
  assert.equal(edit[2], current[2]);
  const inserted = reconcileItems([{ text: 'new' }, { text: 'C' }, { text: 'A' }], current, 'row');
  assert.equal(inserted[1], current[2]);
  assert.equal(inserted[2], current[0]);
  assert.equal(new Set(inserted.map(item => item.id)).size, 3);
  const duplicates = reconcileItems([{ text: 'A' }, { text: 'A' }], [current[0]], 'row');
  assert.equal(duplicates[0], current[0]);
  assert.notEqual(duplicates[1].id, current[0].id);
});

test('legacy tagline JSON preserves IDs while typing', () => {
  const load = modules();
  const { initialCoverState } = load('src/state/initialCover.ts');
  const { jsonToCover } = load('src/utils/coverJson.ts');
  const json = { type: 'tagline', tagline: { text: 'Old text', captionPrefix: 'Core:' } };
  const state = jsonToCover(JSON.stringify(json), initialCoverState);
  const next = jsonToCover(JSON.stringify({ ...json, title: 'Changed' }), state);
  assert.equal(next.tagline, state.tagline);
  json.tagline.text = 'Edited text';
  const edited = jsonToCover(JSON.stringify(json), next);
  assert.equal(edited.tagline.items[0].id, state.tagline.items[0].id);
});

test('fallback stores the original once across text edits and restores it exactly', async t => {
  const storage = fallbackStorage(t);
  const load = modules();
  const { initialCoverState } = load('src/state/initialCover.ts');
  const { saveCoverState } = load('src/state/coverStorage.ts');
  const src = `data:image/png;base64,${'a'.repeat(1024 * 1024)}`;
  const state = { ...initialCoverState, image: { ...initialCoverState.image, src } };
  await Promise.all(Array.from({ length: 20 }, (_, i) => saveCoverState({ ...state, title: `Title ${i}` })));
  assert.equal(storage.writes.filter(key => key.startsWith('chimage-editor-image-')).length, 1);
  assert.ok(storage.getItem('chimage-editor-cover-v1').length < 10000);
  const restored = await modules()('src/state/coverStorage.ts').loadCoverState();
  assert.equal(restored.image.src, src);
  assert.equal(restored.title, 'Title 19');
});

test('interrupted save recovers only newer metadata for the same original', async t => {
  const storage = fallbackStorage(t);
  const load = modules();
  const { initialCoverState } = load('src/state/initialCover.ts');
  const { loadCoverState, saveCoverState, backupPendingCover } = load('src/state/coverStorage.ts');
  const records = {
    state: { ...initialCoverState, title: 'Saved', savedAt: 1 },
    image: `data:image/png;base64,${'a'.repeat(1024 * 1024)}`,
    'image-version': 'original',
  };
  // Имитируем перезагрузку до завершения записи в IndexedDB.
  let pendingTransaction;
  const database = {
    transaction(_, mode) {
      const store = { get: key => ({ result: records[key] }), put() {} };
      const tx = { objectStore: () => store };
      if (mode === 'readonly') queueMicrotask(() => tx.oncomplete());
      else pendingTransaction = tx;
      return tx;
    },
  };
  globalThis.indexedDB.open = () => {
    const request = { result: database };
    queueMicrotask(() => request.onsuccess());
    return request;
  };
  const saved = await loadCoverState();
  const writing = saveCoverState({ ...saved, title: 'Last edit' });
  backupPendingCover();
  const key = 'chimage-editor-pending-v1';
  const pending = storage.getItem(key);
  assert.ok(pending.length < 10000);
  assert.equal(JSON.parse(pending).image.src, null);
  const restore = () => modules()('src/state/coverStorage.ts').loadCoverState();
  const recovered = await restore();
  assert.equal(recovered.title, 'Last edit');
  assert.equal(recovered.image.src, records.image);
  assert.equal(storage.getItem(key), null);

  storage.setItem(key, pending);
  records['image-version'] = 'different';
  assert.equal((await restore()).title, 'Saved');
  storage.setItem(key, pending);
  records['image-version'] = 'original';
  records.state.savedAt = JSON.parse(pending).savedAt + 1;
  assert.equal((await restore()).title, 'Saved');
  pendingTransaction.oncomplete();
  await writing;
  backupPendingCover();
  assert.equal(storage.getItem(key), null);
});

test('failed fallback replacement preserves the previous original and save queue recovers', async t => {
  const storage = fallbackStorage(t);
  const load = modules();
  const { initialCoverState } = load('src/state/initialCover.ts');
  const { saveCoverState } = load('src/state/coverStorage.ts');
  const state = { ...initialCoverState, image: { ...initialCoverState.image, src: 'original' } };
  assert.equal(await saveCoverState(state), true);
  storage.failMetadata = true;
  assert.equal(await saveCoverState({ ...state, image: { ...state.image, src: 'replacement' } }), false);
  const restored = await modules()('src/state/coverStorage.ts').loadCoverState();
  assert.equal(restored.image.src, 'original');
  assert.equal([...storage.values.keys()].filter(key => key.startsWith('chimage-editor-image-')).length, 1);
  storage.failMetadata = false;
  assert.equal(await saveCoverState({ ...state, title: 'Recovered' }), true);
  assert.equal((await modules()('src/state/coverStorage.ts').loadCoverState()).title, 'Recovered');
});

test('only the old disabled default subheader becomes an empty field', async t => {
  const storage = fallbackStorage(t);
  const { initialCoverState } = modules()('src/state/initialCover.ts');
  assert.equal(initialCoverState.plaintext.subheader, '');
  const loadStored = () => modules()('src/state/coverStorage.ts').loadCoverState();
  const legacy = {
    ...initialCoverState,
    plaintext: { ...initialCoverState.plaintext, subheader: 'Подзаголовок' },
  };
  storage.setItem('chimage-editor-cover-v1', JSON.stringify(legacy));
  assert.equal((await loadStored()).plaintext.subheader, '');

  const enabled = { ...legacy, plaintext: { ...legacy.plaintext, subheaderEnabled: true } };
  storage.setItem('chimage-editor-cover-v1', JSON.stringify(enabled));
  assert.equal((await loadStored()).plaintext.subheader, 'Подзаголовок');

  await modules()('src/state/coverStorage.ts').saveCoverState(legacy);
  assert.equal((await loadStored()).plaintext.subheader, 'Подзаголовок');
});

test('legacy saves remain available when IndexedDB migration is unavailable', async t => {
  const storage = fallbackStorage(t);
  const load = modules();
  const { initialCoverState } = load('src/state/initialCover.ts');
  storage.setItem('chimage-editor-cover-v1', JSON.stringify(initialCoverState));
  const restored = await load('src/state/coverStorage.ts').loadCoverState();
  assert.equal(restored.image.src, initialCoverState.image.src);
  assert.ok(storage.getItem('chimage-editor-cover-v1'));
});
