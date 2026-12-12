import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { coverFileName } from '../utils/coverFileName';
import { useCoverMeta } from '../context/CoverContext';
import { copyPngBlob, renderCover, toPngBlob } from '../utils/coverExport';
import { downloadBlob } from '../utils/download';
import { todayISODate } from '../utils/date';
import { useStableCallback } from './useStableCallback';
import { useShowError } from '../components/ErrorToasts/ErrorToasts';

const SCALE_STORAGE_KEY = 'chimage-editor-export-scale';

function loadScale(): number {
  try {
    return localStorage.getItem(SCALE_STORAGE_KEY) === '1' ? 1 : 2;
  } catch {
    return 2;
  }
}

type ExportAction = 'download' | 'copy';

export function useCoverExport(getNode: () => HTMLElement | null) {
  const { type } = useCoverMeta();
  const [pending, setPending] = useState<ExportAction | null>(null);
  const [scale, setScale] = useState(loadScale);
  const [copied, setCopied] = useState(false);
  const showError = useShowError();

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const onScaleChange = useStableCallback((value: number) => {
    setScale(value);
    try {
      localStorage.setItem(SCALE_STORAGE_KEY, String(value));
    } catch {
      // Квота переполнена — выбор живёт до перезагрузки.
    }
  });

  const exportPng = useStableCallback(async (action: ExportAction) => {
    const node = getNode();
    if (pending) return;
    setCopied(false);
    if (!node) {
      showError('Предпросмотр недоступен. Повторите загрузку обложки.');
      return;
    }
    const copy = action === 'copy';
    if (copy && (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined')) {
      showError('Копирование недоступно в этом браузере. Скачайте PNG.');
      return;
    }
    // Blur применяет типографику в том числе при вызове с клавиатуры.
    flushSync(() => (document.activeElement as HTMLElement | null)?.blur());
    setPending(action);
    try {
      const png = renderCover(node, scale).then(toPngBlob);
      if (copy) {
        await copyPngBlob(png);
        setCopied(true);
      } else {
        downloadBlob(await png, coverFileName(type, todayISODate()));
      }
    } catch (error) {
      console.error('Экспорт PNG не удался:', error);
      showError(copy ? 'Не удалось скопировать PNG. Проверьте доступ к буферу обмена.' : 'Не удалось собрать PNG.');
    } finally {
      setPending(null);
    }
  });

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.altKey || !event.shiftKey ||
          !(event.metaKey || event.ctrlKey) || (event.code !== 'KeyC' && event.key.toLowerCase() !== 'c')) return;
      event.preventDefault();
      if (!event.repeat) void exportPng('copy');
    };
    document.addEventListener('keydown', keydown);
    return () => document.removeEventListener('keydown', keydown);
  }, [exportPng]);

  return { pending, scale, onScaleChange, exportPng, copied };
}
