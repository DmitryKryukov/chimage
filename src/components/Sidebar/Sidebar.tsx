import { lazy, Suspense, useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { useCoverActions, useCoverDispatch, useCoverFileImport, useCoverMeta, useCoverBody, useCoverTitle } from '../../context/CoverContext';
import { useFileDrop } from '../../hooks/useFileDrop';
import type { Theme } from '../../hooks/useTheme';
import type { ImageMode } from '../../types/cover';
import { devRender } from '../../dev/renderProbe';
import { ErrorBoundary } from '../ErrorBoundary/ErrorBoundary';
import { ExportControls } from '../ExportControls/ExportControls';
import { FileDrop } from '../FileDrop/FileDrop';
import { ListEditor } from '../ListEditor/ListEditor';
import { ParagraphsEditor } from '../ParagraphsEditor/ParagraphsEditor';
import { PlatformSelect } from '../PlatformSelect/PlatformSelect';
import { TaglineEditor } from '../TaglineEditor/TaglineEditor';
import { TemplateSwitcher } from '../TemplateSwitcher/TemplateSwitcher';
import { TextField } from '../TextField/TextField';
import { TextAreaField } from '../TextAreaField/TextAreaField';
import { ThemeSwitch } from '../ThemeSwitch/ThemeSwitch';
import { Toggle } from '../Toggle/Toggle';
import { SidebarSection } from './SidebarSection';
import { ChimageLogo } from '../Icon/chimageLogo';
import { ModeSwitch } from '../ModeSwitch/ModeSwitch';
import { ResetSwitch } from '../ResetSwitch/ResetSwitch';


import { useSegmentedThumb } from '../../hooks/useSegmentedThumb';
import './Sidebar.scss';

// Подсветка кода загружается отдельно и успевает прогреться при наведении.
const loadJsonEditor = () => import('../JsonEditor/JsonEditor');
const JsonEditor = lazy(async () => ({ default: (await loadJsonEditor()).JsonEditor }));

interface SidebarProps {
  theme: Theme;
  onThemeToggle: () => void;
  coverRef: RefObject<HTMLDivElement | null>;
}

const IMAGE_MODES: Array<{ value: ImageMode; label: string }> = [
  { value: 'upload', label: 'Своя картинка' },
  { value: 'placeholder', label: 'Плейсхолдер' },
];

// Progressive blur на краях ленты: 8 стеклянных полос с нарастающим
// размытием и мягкими алфа-рампами (см. Sidebar.scss).
const BLUR_BANDS = [1, 2, 3, 4, 5, 6, 7, 8];

function BlurRamp({ side, layerRef }: {
  side: 'top' | 'bottom';
  layerRef?: RefObject<HTMLDivElement>;
}) {
  return (
    <div className={`sidebar__blur sidebar__blur--${side}`} ref={layerRef} aria-hidden="true">
      {BLUR_BANDS.map((i) => (
        <span key={i} className="sidebar__blur-band" style={{ '--i': i } as CSSProperties} />
      ))}
    </div>
  );
}

function TitleField() {
  const title = useCoverTitle();
  const { setTitle } = useCoverActions();
  return <TextAreaField fieldId="title" label="Заголовок" value={title} onChange={setTitle} />;
}

function SubheaderField() {
  const { plaintext } = useCoverBody();
  const actions = useCoverActions();
  const subheaderInputRef = useRef<HTMLInputElement>(null);
  const wasSubheaderEnabled = useRef(plaintext.subheaderEnabled);

  // Включили тоггл «Заголовок» — сразу ставим фокус в раскрывающееся поле,
  // чтобы можно было печатать, не кликая второй раз. Срабатывает только на
  // переходе off → on, не трогая фокус при монтировании и смене типа обложки.
  useLayoutEffect(() => {
    const wasEnabled = wasSubheaderEnabled.current;
    wasSubheaderEnabled.current = plaintext.subheaderEnabled;
    if (wasEnabled || !plaintext.subheaderEnabled) return;
    const input = subheaderInputRef.current;
    if (!input) return;
    // Поле открывается рядом с переключателем.
    input.focus({ preventScroll: true });
    const end = input.value.length;
    input.setSelectionRange(end, end);
  }, [plaintext.subheaderEnabled]);

  return (
    <div className="sidebar__block">
      <Toggle
        label="Подзаголовок"
        checked={plaintext.subheaderEnabled}
        onChange={actions.setSubheaderEnabled}
      />
      {/* Поле раскрывается анимацией: сначала появляется место,
          затем содержимое проявляется из blur+opacity
          (см. sidebar__reveal). */}
      <div
        className={`sidebar__reveal${plaintext.subheaderEnabled ? ' sidebar__reveal--open' : ''}`}
      >
        <div className="sidebar__reveal-inner">
          <TextField
            label="Текст подзаголовка"
            hideLabel
            placeholder="Подзаголовок"
            fieldId="subheader"
            value={plaintext.subheader}
            onChange={actions.setSubheader}
            inputRef={subheaderInputRef}
          />
        </div>
      </div>
    </div>
  );
}

export function Sidebar({ theme, onThemeToggle, coverRef }: SidebarProps) {
  import.meta.env.DEV && devRender('Sidebar');
  const { type, image } = useCoverMeta();
  const actions = useCoverActions();
  const { importImage } = useCoverFileImport();
  const dispatch = useCoverDispatch();
  const getNode = useCallback(() => coverRef.current, [coverRef]);
  const rootRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const topBlurRef = useRef<HTMLDivElement>(null);

  // Режим формы: отдельные поля (по умолчанию) или единый JSON-конфиг.
  const [formMode, setFormMode] = useState<'fields' | 'json'>('fields');
  const fieldsScrollTop = useRef(0);
  useFileDrop(() => {
    fieldsScrollTop.current = 0;
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    setFormMode('fields');
  });

  const toggleFormMode = () => {
    if (formMode === 'fields') fieldsScrollTop.current = bodyRef.current?.scrollTop ?? 0;
    setFormMode(formMode === 'json' ? 'fields' : 'json');
  };

  // Панель «Источник картинки» — живая: пружинит при переключении
  // и тянется указателем к соседнему сегменту (см. useSegmentedThumb).
  const { trackRef, thumbRef, trackProps, select } = useSegmentedThumb({
    index: IMAGE_MODES.findIndex((mode) => mode.value === image.mode),
    count: IMAGE_MODES.length,
    onIndexChange: (next) => actions.setImageMode(IMAGE_MODES[next].value),
  });

  // Прогрессивный blur сверху живёт только при скролле: в покое контент под
  // шапкой без помутнения, при прокрутке вниз зона блюра растёт вместе с ней
  // (от 0 до header + 36px за первые 24px скролла) и мягко накрывает элементы.
  useLayoutEffect(() => {
    const body = bodyRef.current;
    const root = rootRef.current;
    const header = headerRef.current;
    const footer = footerRef.current;
    const topBlur = topBlurRef.current;
    if (!body || !root || !header || !footer || !topBlur) return;
    let frame = 0;
    let headerHeight = -1;
    let footerHeight = -1;
    let blurHeight = -1;
    let scrollbarWidth = -1;
    const nextBlurHeight = () =>
      (headerHeight + 36) * Math.min(1, Math.max(0, body.scrollTop) / 24);
    const syncScroll = () => {
      frame = 0;
      const next = nextBlurHeight();
      if (next === blurHeight) return;
      blurHeight = next;
      // Переменная нужна только верхнему оверлею, а не всему дереву формы.
      topBlur.style.setProperty('--sidebar-blur-top-h', `${next}px`);
    };
    const schedule = () => {
      if (!frame && nextBlurHeight() !== blurHeight) frame = requestAnimationFrame(syncScroll);
    };
    const syncSize = () => {
      // Геометрию читаем только при изменении размеров, до записей в style.
      const nextHeader = header.offsetHeight;
      const nextFooter = footer.offsetHeight;
      const gutter = body.offsetWidth - body.clientWidth;
      if (gutter !== scrollbarWidth) {
        scrollbarWidth = gutter;
        root.style.setProperty('--sidebar-gutter', `${gutter}px`);
      }
      if (nextHeader !== headerHeight) {
        headerHeight = nextHeader;
        root.style.setProperty('--sidebar-header-h', `${nextHeader}px`);
      }
      if (nextFooter !== footerHeight) {
        footerHeight = nextFooter;
        root.style.setProperty('--sidebar-footer-h', `${nextFooter}px`);
      }
      if (frame) cancelAnimationFrame(frame);
      syncScroll();
    };
    if (formMode === 'fields') body.scrollTop = fieldsScrollTop.current;
    syncSize();
    if (formMode === 'fields') body.addEventListener('scroll', schedule, { passive: true });
    const observer = new ResizeObserver(syncSize);
    observer.observe(header);
    observer.observe(footer);
    observer.observe(body);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      body.removeEventListener('scroll', schedule);
    };
  }, [formMode]);

  return (
    <aside className={`sidebar${formMode === 'json' ? ' sidebar--json' : ''}`} ref={rootRef}>
      <header className="sidebar__header" ref={headerRef}>
        <h1 className="sidebar__title">
          <ChimageLogo className="sidebar__logo" role="img" aria-label="Chimage Editor" />
        </h1>
        <div className="sidebar__header-actions">
          <ModeSwitch
            isJson={formMode === 'json'}
            theme={theme}
            onPrepare={() => { void loadJsonEditor().catch(() => {}); }}
            onToggle={toggleFormMode}
          />
          <ResetSwitch onReset={(all) => dispatch({ type: 'reset-template-data', all })} />
          <ThemeSwitch theme={theme} onToggle={onThemeToggle} />
        </div>
      </header>

      <div className="sidebar__body" ref={bodyRef}>
        {/* Режим полей: форма отдельными полями; в JSON-режиме скрыта. */}
        <div className="sidebar__form" hidden={formMode === 'json'}>
        <SidebarSection title="Тип обложки">
          <TemplateSwitcher value={type} onChange={actions.setCoverType} />
        </SidebarSection>

        <SidebarSection title="Заголовок">
          <TitleField />
        </SidebarSection>

        {type === 'list' && (
          <SidebarSection title="Буллиты">
            <ListEditor />
          </SidebarSection>
        )}

        {type === 'plaintext' && (
          <SidebarSection title="Плейнтекст">
            <SubheaderField />
            <ParagraphsEditor />
          </SidebarSection>
        )}

        {type === 'tagline' && (
          <SidebarSection title="Таглайн">
            {/* Таглайн — список пунктов «заголовок + текст», растёт кнопкой
                «Добавить таглайн». Строка обложки повторяет пункт один в один
                (см. TaglineBlock). */}
            <TaglineEditor />
          </SidebarSection>
        )}

        <SidebarSection title="Картинка">
          <div
            className="sidebar__modes"
            role="radiogroup"
            aria-label="Источник картинки"
            ref={trackRef}
            {...trackProps}
          >
            {/* Панель — рамка с клоном подписей: активный текст обрезается
                её формой, а под панелью лежат неактивные подписи сегментов. */}
            <span className="sidebar__modes-thumb" ref={thumbRef} aria-hidden="true">
              <span className="sidebar__modes-thumb-shift">
                <span className="sidebar__modes-thumb-labels">
                  {IMAGE_MODES.map((mode) => (
                    <span key={mode.value} className="sidebar__modes-thumb-label">
                      {mode.label}
                    </span>
                  ))}
                </span>
              </span>
            </span>
            {IMAGE_MODES.map((mode, modeIndex) => (
              <button
                key={mode.value}
                className={`sidebar__mode${
                  image.mode === mode.value ? ' sidebar__mode--active' : ''
                }`}
                type="button"
                role="radio"
                aria-checked={image.mode === mode.value}
                tabIndex={image.mode === mode.value ? 0 : -1}
                onClick={() => select(modeIndex)}
              >
                {mode.label}
              </button>
            ))}
          </div>
          {image.mode === 'upload' ? (
            <FileDrop src={image.src} onChange={actions.setImageSrc} onFile={importImage} />
          ) : (
            <PlatformSelect value={image.platform} onChange={actions.setPlatform} />
          )}
        </SidebarSection>
        </div>

        {formMode === 'json' && (
          <section
            className="sidebar__section sidebar__section--json"
            role="group"
            aria-label="JSON-конфигурация"
          >
            <ErrorBoundary area="Редактор JSON">
              <Suspense fallback={<div className="sidebar__loading" role="status">Загружаем редактор…</div>}>
                <JsonEditor />
              </Suspense>
            </ErrorBoundary>
          </section>
        )}
      </div>

      <BlurRamp side="top" layerRef={topBlurRef} />
      <BlurRamp side="bottom" />

      <footer className="sidebar__footer" ref={footerRef}>
        <ErrorBoundary area="Панель экспорта">
          <ExportControls getNode={getNode} />
        </ErrorBoundary>
      </footer>
    </aside>
  );
}
