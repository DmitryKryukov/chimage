import type { TaglineItem } from '../types/cover';
import { reconcileItems } from '../state/reconcileItems';

/**
 * Декодирование таглайна из хранилища и JSON-конфига. Понимает и новую форму
 * ({items: [{title, text}]}), и старую ({text, captionPrefix, captionText}).
 * Миграция по правилу переноса из комментария к форме: большой текст строки
 * уезжает в текст пункта («перенести в поле»), старый captionText остаётся
 * запасным источником на случай пустого текста. Заголовок — бывший жирный
 * префикс. Форма входа не валидируется строго: хранилище не кидает ошибок,
 * строгий разбор JSON-конфига живёт в coverJson.
 */
export function decodeTagline(raw: unknown, fallback: TaglineItem[]): TaglineItem[] {
  if (raw === null || typeof raw !== 'object') return fallback;
  const rec = raw as Record<string, unknown>;

  if (Array.isArray(rec.items)) {
    const items = rec.items
      .filter(
        (entry): entry is Record<string, unknown> => entry !== null && typeof entry === 'object',
      )
      .map((entry) => ({
        title: typeof entry.title === 'string' ? entry.title : '',
        text: typeof entry.text === 'string' ? entry.text : '',
      }));
    return reconcileItems<TaglineItem>(items, fallback, 'tagline');
  }

  const text = typeof rec.text === 'string' ? rec.text : '';
  const title = typeof rec.captionPrefix === 'string' ? rec.captionPrefix : '';
  const captionText = typeof rec.captionText === 'string' ? rec.captionText : '';
  if (text === '' && title === '' && captionText === '') return fallback;
  return reconcileItems<TaglineItem>([
    { title, text: text.trim() !== '' ? text : captionText },
  ], fallback, 'tagline');
}
