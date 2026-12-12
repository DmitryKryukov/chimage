import type { CoverState } from '../types/cover';
import { decodeCoverState } from './coverSchema';
import { initialCoverState } from './initialCover';

const STORAGE_KEY = 'chimage-editor-cover-v1';
const PENDING_KEY = 'chimage-editor-pending-v1';
const IMAGE_KEY_PREFIX = 'chimage-editor-image-';
const DATABASE_NAME = 'chimage-editor';
const STORE_NAME = 'cover';
const STORAGE_VERSION = 2;

function decodeStoredCover(raw: CoverState & { version?: number }): CoverState {
  const state = decodeCoverState(raw, initialCoverState);
  const { plaintext } = state;
  if (raw.version === undefined && !plaintext.subheaderEnabled && plaintext.subheader === 'Подзаголовок') {
    return { ...state, plaintext: { ...plaintext, subheader: '' } };
  }
  return state;
}

function coverMetadata(state: CoverState) {
  return { ...state, version: STORAGE_VERSION, image: { ...state.image, src: null } };
}

let databasePromise: Promise<IDBDatabase> | undefined;
let savedImage: string | null | undefined;
let savedImageVersion: string | undefined;
let savedState: CoverState | undefined;
let pendingWrite: { state: CoverState; savedAt: number } | undefined;
let localImageKey: string | undefined;
let localImage: string | null | undefined;
let hasLocalState = false;
let localFallback = false;

function openDatabase(): Promise<IDBDatabase> {
  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, 1);
      let blocked = false;
      request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
      request.onerror = () => reject(request.error);
      request.onblocked = () => {
        blocked = true;
        reject(new Error('Хранилище занято другой вкладкой'));
      };
      request.onsuccess = () => {
        const database = request.result;
        if (blocked) {
          database.close();
          return;
        }
        database.onversionchange = () => {
          database.close();
          databasePromise = undefined;
          savedImage = undefined;
          savedImageVersion = undefined;
          savedState = undefined;
        };
        resolve(database);
      };
    });
  }
  return databasePromise;
}

/** Метаданные и оригинал читаются из одной согласованной транзакции. */
async function readDatabase(): Promise<{ state: CoverState; savedAt: number } | undefined> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const state = store.get('state');
    const image = store.get('image');
    const imageVersion = store.get('image-version');
    transaction.onabort = () => reject(transaction.error);
    transaction.onerror = () => reject(transaction.error);
    transaction.oncomplete = () => {
      if (state.result === undefined) return resolve(undefined);
      try {
        const raw = state.result as CoverState & { savedAt?: number };
        const decoded = decodeStoredCover({
          ...raw, image: { ...raw.image, src: image.result ?? null },
        });
        savedImageVersion = imageVersion.result;
        resolve({ state: decoded, savedAt: raw.savedAt ?? 0 });
      } catch (error) {
        reject(error);
      }
    };
  });
}

async function writeDatabase(state: CoverState, savedAt = Date.now()): Promise<void> {
  const imageVersion = state.image.src === savedImage && savedImageVersion
    ? savedImageVersion : crypto.randomUUID();
  // Один маркер используется и следующими правками, пока фото ещё пишется.
  // Наличие оригинала проверяется по этому маркеру внутри транзакции.
  savedImage = state.image.src;
  savedImageVersion = imageVersion;
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    // Текст сохраняется без base64. Оригинал пишется только при замене фото,
    // в той же транзакции — прерывание записи не смешает два сохранения.
    store.put({ ...coverMetadata(state), savedAt }, 'state');
    // Сравниваем маленький маркер, а не читаем оригинал при каждом символе.
    // Другая вкладка могла заменить картинку после нашей последней записи.
    const storedVersion = store.get('image-version');
    storedVersion.onsuccess = () => {
      if (storedVersion.result === imageVersion) return;
      store.put(state.image.src, 'image');
      store.put(imageVersion, 'image-version');
    };
    transaction.onabort = () => reject(transaction.error);
    transaction.onerror = () => reject(transaction.error);
    transaction.oncomplete = () => resolve();
  });
}

// При перезагрузке браузер может прервать даже уже запущенную транзакцию.
// Синхронно страхуем только незавершённую запись, без копирования оригинала.
export function backupPendingCover() {
  if (!pendingWrite || !savedImageVersion) return;
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify({
      ...coverMetadata(pendingWrite.state), savedAt: pendingWrite.savedAt, imageVersion: savedImageVersion,
    }));
  } catch { /* Основная запись в IndexedDB уже запущена. */ }
}

function recoverPendingCover(state: CoverState, savedAt: number): CoverState {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (!raw) return state;
    localStorage.removeItem(PENDING_KEY);
    const pending = JSON.parse(raw);
    // Не откатываем более новую правку другой вкладки и не подменяем фото.
    if (pending.savedAt > savedAt && savedImageVersion && pending.imageVersion === savedImageVersion) {
      return decodeStoredCover({ ...pending, image: { ...pending.image, src: state.image.src } });
    }
  } catch { /* Повреждённая копия не мешает загрузить основное сохранение. */ }
  return state;
}

/** Читаем прежний формат и резервный формат с отдельным ключом картинки. */
function readLocalState(): CoverState | undefined {
  localImageKey = undefined;
  localImage = undefined;
  hasLocalState = false;
  localFallback = false;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw);
    const key: unknown = parsed?.imageStorageKey;
    if (typeof key === 'string' && key.startsWith(IMAGE_KEY_PREFIX)) {
      localImageKey = key;
      parsed.image = { ...parsed.image, src: localStorage.getItem(key) };
    }
    const state = decodeStoredCover(parsed);
    localImage = state.image.src;
    hasLocalState = true;
    localFallback = parsed.storage === 'local';
    return state;
  } catch {
    return undefined;
  }
}

/** Если IndexedDB недоступен, base64 всё равно не переписывается при вводе. */
function writeLocalState(state: CoverState): boolean {
  const src = state.image.src;
  let nextKey: string | undefined;
  try {
    nextKey = src === null ? undefined : src === localImage && localImageKey
      ? localImageKey : `${IMAGE_KEY_PREFIX}${crypto.randomUUID()}`;
    if (nextKey && nextKey !== localImageKey) localStorage.setItem(nextKey, src!);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      ...coverMetadata(state), imageStorageKey: nextKey, storage: 'local',
    }));
  } catch {
    // Не удаляем прежний оригинал, если новое сохранение не поместилось.
    if (nextKey && nextKey !== localImageKey) {
      try { localStorage.removeItem(nextKey); } catch { /* Хранилище недоступно. */ }
    }
    return false;
  }
  if (localImageKey && localImageKey !== nextKey) {
    try { localStorage.removeItem(localImageKey); } catch { /* Не влияет на сохранение. */ }
  }
  localImageKey = nextKey;
  localImage = src;
  hasLocalState = true;
  localFallback = true;
  return true;
}

function clearLocalState(): void {
  if (!hasLocalState) return;
  try {
    localStorage.removeItem(STORAGE_KEY);
    if (localImageKey) localStorage.removeItem(localImageKey);
    hasLocalState = false;
    localFallback = false;
    localImageKey = undefined;
    localImage = undefined;
  } catch { /* Прежняя копия остаётся доступной при отказе хранилища. */ }
}

/** Восстанавливаем фото до первого рендера, без пустого кадра и гонки с вводом. */
export async function loadCoverState(): Promise<CoverState> {
  const local = readLocalState();
  // Резервная запись появилась после отказа IndexedDB и новее его снимка.
  if (!localFallback) {
    try {
      const stored = await readDatabase();
      if (stored) {
        savedState = stored.state;
        savedImage = stored.state.image.src;
        clearLocalState();
        // Восстановленный снимок провайдер сохранит при первом рендере.
        return recoverPendingCover(stored.state, stored.savedAt);
      }
    } catch { /* Пробуем прежнее или резервное сохранение. */ }
  }
  if (!local) return initialCoverState;
  try {
    await writeDatabase(local);
    savedState = local;
    clearLocalState();
  } catch { /* Оригинал остаётся в localStorage до успешного переноса. */ }
  return local;
}

/** IndexedDB выполняет readwrite-транзакции одного store по порядку. */
export async function saveCoverState(state: CoverState): Promise<boolean> {
  if (state === savedState && !pendingWrite) return true;
  const write = { state, savedAt: performance.timeOrigin + performance.now() };
  pendingWrite = write;
  try {
    try {
      await writeDatabase(state, write.savedAt);
      clearLocalState();
    } catch {
      if (!writeLocalState(state)) return false;
    }
    savedState = state;
    return true;
  } finally {
    if (pendingWrite === write) pendingWrite = undefined;
  }
}
