import { memo, useEffect, useRef, useState } from 'react';
import { useCoverExport } from '../../hooks/useCoverExport';
import { devRender } from '../../dev/renderProbe';
import { Icon } from '../Icon/Icon';
import './ExportControls.scss';

const SCALES: Array<{ value: number; label: string }> = [
  { value: 1, label: 'Размер ×1' },
  { value: 2, label: 'Размер ×2' },
];

const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘⇧C' : 'Ctrl+Shift+C';

interface ExportControlsProps {
  getNode: () => HTMLElement | null;
}

export const ExportControls = memo(function ExportControls({ getNode }: ExportControlsProps) {
  import.meta.env.DEV && devRender('ExportControls');
  const { pending, scale, onScaleChange, exportPng, copied } = useCoverExport(getNode);
  const isExporting = pending !== null;
  const [isScaleOpen, setIsScaleOpen] = useState(false);
  const actionRef = useRef<HTMLDivElement | null>(null);
  const scaleRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (isExporting) setIsScaleOpen(false);
  }, [isExporting]);

  // Клик мимо и Escape закрывают меню масштаба; Escape возвращает фокус
  // на подпись «N×» — типичное поведение дропдауна.
  useEffect(() => {
    if (!isScaleOpen) return undefined;
    const handlePointerDown = (event: PointerEvent) => {
      if (!actionRef.current?.contains(event.target as Node)) setIsScaleOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsScaleOpen(false);
        scaleRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isScaleOpen]);

  return (
    <div className="export-controls">
      <div className="export-controls__action" ref={actionRef}>
        <button
          className="export-controls__button"
          aria-busy={pending === 'download'}
          type="button"
          onClick={() => exportPng('download')}
          disabled={isExporting}
        >
          {pending === 'download' ? (
            <span className="export-controls__button-label">Готовим PNG…</span>
          ) : (
            <>
              <Icon name="download" size={18} />
              <span className="export-controls__button-label">Скачать PNG</span>
            </>
          )}
        </button>
        {/* Подпись масштаба «живёт» внутри CTA визуально, но остаётся
            отдельной кнопкой: клик по ней открывает меню, а не качает PNG. */}
        <button
          ref={scaleRef}
          className="export-controls__scale"
          type="button"
          aria-haspopup="menu"
          aria-expanded={isScaleOpen}
          aria-label={`Масштаб экспорта: ${scale}×`}
          disabled={isExporting}
          onClick={() => setIsScaleOpen((open) => !open)}
        >
          <span className="export-controls__scale-value">{scale}×</span>
          <Icon name="chevron" size={12} />
        </button>
        {/* Меню живёт в DOM и в закрытом состоянии (visibility: hidden):
            так вход и выход анимируются переходами, а не подменой разметки. */}
        <div
          className="export-controls__scale-menu"
          role="menu"
          aria-label="Масштаб экспорта"
          data-open={isScaleOpen ? '' : undefined}
        >
          {SCALES.map((option) => (
            <button
              key={option.value}
              className={`export-controls__scale-item${
                option.value === scale ? ' export-controls__scale-item--active' : ''
              }`}
              type="button"
              role="menuitemradio"
              aria-checked={option.value === scale}
              onClick={() => {
                onScaleChange(option.value);
                setIsScaleOpen(false);
              }}
            >
              <span>{option.label}</span>
              {option.value === scale && <Icon name="check" size={14} />}
            </button>
          ))}
        </div>
      </div>
      <button
        className="export-controls__copy"
        data-active={pending === 'copy' || copied ? '' : undefined}
        type="button"
        aria-label="Скопировать PNG"
        aria-busy={pending === 'copy'}
        aria-keyshortcuts="Meta+Shift+C Control+Shift+C"
        title={`Скопировать PNG · ${scale}× (${shortcut})`}
        disabled={isExporting}
        onClick={() => exportPng('copy')}
      >
        <Icon name={copied ? 'check' : 'copy'} size={20} />
      </button>
      <div className="export-controls__notice" role="status">
        {pending === 'copy' ? 'Копируем PNG…' : copied ? 'PNG скопирован' : ''}
      </div>
    </div>
  );
});
