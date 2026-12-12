import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  type Dispatch,
  type ReactNode,
} from 'react';
import type {
  Bullet,
  CoverAction,
  CoverState,
  CoverType,
  ImageMode,
  Paragraph,
  Platform,
  TaglineItem,
} from '../types/cover';
import { bullet, taglineItem } from '../utils/id';
import { createCoverAutosave } from '../state/coverAutosave';
import { backupPendingCover, saveCoverState } from '../state/coverStorage';
import { useFileImport } from '../hooks/useFileImport';
import { useCoverHistory, type CoverHistoryCommands } from '../hooks/useCoverHistory';
import { useShowError } from '../components/ErrorToasts/ErrorToasts';

/**
 * Состояние обложки разделено по частоте изменений:
 * - TitleContext и BodyContext — независимый ввод заголовка и строк;
 * - MetaContext — редкие переключения (тип обложки, картинка);
 * - DispatchContext — стабильный dispatch (рефлейктор действий: useCoverActions).
 * Потребители подписываются только на свой слайс, поэтому ввод символа
 * не перерисовывает ветки, которым не изменился их слайс.
 */
export type CoverTextSlice = Pick<CoverState, 'title' | 'list' | 'plaintext' | 'tagline'>;
export type CoverMetaSlice = Pick<CoverState, 'type' | 'image'>;

const TitleContext = createContext<string | null>(null);
const BodyContext = createContext<Omit<CoverTextSlice, 'title'> | null>(null);
const MetaContext = createContext<CoverMetaSlice | null>(null);
const DispatchContext = createContext<Dispatch<CoverAction> | null>(null);
const ResetRevisionContext = createContext(0);
const FileImportContext = createContext<ReturnType<typeof useFileImport> | null>(null);
const HistoryRevisionContext = createContext(0);
const HistoryCommandsContext = createContext<CoverHistoryCommands | null>(null);

export function CoverProvider({ children, initialState }: {
  children: ReactNode;
  initialState: CoverState;
}) {
  const { cover: state, group, resetRevision, restoreRevision, dispatch, commands } = useCoverHistory(initialState);
  const fileImport = useFileImport(state, dispatch, resetRevision + restoreRevision);
  const showError = useShowError();
  const autosave = useMemo(() => {
    // При заполненном хранилище предупреждаем один раз за серию неудачных записей.
    let failed = false;
    return createCoverAutosave(async cover => {
      const saved = await saveCoverState(cover);
      if (!saved && !failed) showError('Черновик не сохранён. Скопируйте JSON перед закрытием редактора.');
      failed = !saved;
    });
  }, [showError]);
  const editingText = group !== null;

  useEffect(() => {
    autosave.save(state, editingText && !document.hidden);
  }, [autosave, state, editingText]);

  useEffect(() => {
    const onPageHide = () => {
      autosave.flush();
      backupPendingCover();
    };
    const onVisibilityChange = () => {
      if (document.hidden) autosave.flush();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      autosave.flush();
    };
  }, [autosave]);

  const body = useMemo(
    () => ({
      list: state.list,
      plaintext: state.plaintext,
      tagline: state.tagline,
    }),
    [state.list, state.plaintext, state.tagline],
  );
  const meta = useMemo<CoverMetaSlice>(
    () => ({ type: state.type, image: state.image }),
    [state.type, state.image],
  );

  return (
    <DispatchContext.Provider value={dispatch}>
      <MetaContext.Provider value={meta}>
        <ResetRevisionContext.Provider value={resetRevision}>
          <FileImportContext.Provider value={fileImport}>
            <HistoryCommandsContext.Provider value={commands}>
              <HistoryRevisionContext.Provider value={restoreRevision}>
                <TitleContext.Provider value={state.title}>
                  <BodyContext.Provider value={body}>{children}</BodyContext.Provider>
                </TitleContext.Provider>
              </HistoryRevisionContext.Provider>
            </HistoryCommandsContext.Provider>
          </FileImportContext.Provider>
        </ResetRevisionContext.Provider>
      </MetaContext.Provider>
    </DispatchContext.Provider>
  );
}

export function useCoverHistoryRevision(): number {
  return useContext(HistoryRevisionContext);
}

export function useCoverHistoryCommands(): CoverHistoryCommands {
  const value = useContext(HistoryCommandsContext);
  if (!value) throw new Error('useCoverHistoryCommands должен использоваться внутри CoverProvider');
  return value;
}

export function useCoverResetRevision(): number {
  return useContext(ResetRevisionContext);
}

export function useCoverFileImport() {
  const value = useContext(FileImportContext);
  if (!value) throw new Error('useCoverFileImport должен использоваться внутри CoverProvider');
  return value;
}

export function useCoverTitle() {
  const value = useContext(TitleContext);
  if (value === null) throw new Error('useCoverTitle должен использоваться внутри CoverProvider');
  return value;
}

export function useCoverBody() {
  const value = useContext(BodyContext);
  if (!value) throw new Error('useCoverBody должен использоваться внутри CoverProvider');
  return value;
}

export function useCoverText(): CoverTextSlice {
  const title = useCoverTitle();
  const body = useCoverBody();
  return useMemo(() => ({ title, ...body }), [title, body]);
}

export function useCoverMeta(): CoverMetaSlice {
  const value = useContext(MetaContext);
  if (!value) throw new Error('useCoverMeta должен использоваться внутри CoverProvider');
  return value;
}

export function useCoverDispatch(): Dispatch<CoverAction> {
  const value = useContext(DispatchContext);
  if (!value) throw new Error('useCoverDispatch должен использоваться внутри CoverProvider');
  return value;
}

export interface CoverActions {
  setCoverType: (value: CoverType) => void;
  setTitle: (value: string) => void;
  addListItem: () => void;
  removeListItem: (id: string) => void;
  updateListItem: (id: string, patch: Partial<Omit<Bullet, 'id'>>) => void;
  setSubheaderEnabled: (value: boolean) => void;
  setSubheader: (value: string) => void;
  setParagraphs: (value: Paragraph[], separate?: boolean) => void;
  addTaglineItem: () => void;
  removeTaglineItem: (id: string) => void;
  updateTaglineItem: (id: string, patch: Partial<Omit<TaglineItem, 'id'>>) => void;
  setImageMode: (value: ImageMode) => void;
  setImageSrc: (value: string | null) => void;
  setPlatform: (value: Platform) => void;
}

/**
 * Единый контроллер полей обложки: все обработчики имеют формат
 * `(value) => void` и стабильную идентичность (зависят только от dispatch) —
 * мемоизированные листья получают неизменные ссылки и отсекают рендеры.
 */
export function useCoverActions(): CoverActions {
  const dispatch = useCoverDispatch();

  return useMemo<CoverActions>(
    () => ({
      setCoverType: (value) => dispatch({ type: 'set-cover-type', value }),
      setTitle: (value) => dispatch({ type: 'set-title', value }),
      addListItem: () => dispatch({ type: 'add-list-item', item: bullet('', '') }),
      removeListItem: (id) => dispatch({ type: 'remove-list-item', id }),
      updateListItem: (id, patch) => dispatch({ type: 'update-list-item', id, patch }),
      setSubheaderEnabled: (value) => dispatch({ type: 'set-subheader-enabled', value }),
      setSubheader: (value) => dispatch({ type: 'set-subheader', value }),
      setParagraphs: (value, separate) => dispatch({ type: 'set-paragraphs', value, separate }),
      addTaglineItem: () => dispatch({ type: 'add-tagline-item', item: taglineItem('', '') }),
      removeTaglineItem: (id) => dispatch({ type: 'remove-tagline-item', id }),
      updateTaglineItem: (id, patch) => dispatch({ type: 'update-tagline-item', id, patch }),
      setImageMode: (value) => dispatch({ type: 'set-image-mode', value }),
      setImageSrc: (value) => dispatch({ type: 'set-image-src', value }),
      setPlatform: (value) => dispatch({ type: 'set-platform', value }),
    }),
    [dispatch],
  );
}
