import { reconcileItems } from '../state/reconcileItems';
import type { Paragraph } from '../types/cover';
import { typograf } from './typograf';

// Для выделения и правок граница абзацев занимает ровно одну позицию.
// В состоянии остаются отдельные абзацы с \n внутри.
export const PARAGRAPH_BREAK = '\u2029';

export function paragraphText(paragraphs: Paragraph[]): string {
  return paragraphs.map(item => item.text).join(PARAGRAPH_BREAK);
}

/** В JSON один перевод строки остаётся внутри абзаца, два разделяют абзацы.
 * Для соседних мягких переносов и переноса перед границей нужен явный
 * разделитель строк U+2028, иначе после разбора они станут абзацем. */
export function paragraphsToJsonText(paragraphs: Paragraph[]): string {
  return paragraphs.map(({ text }, index) =>
    text.replace(/\n+/g, (breaks, offset) => {
      const beforeParagraph = offset + breaks.length === text.length && index < paragraphs.length - 1;
      return breaks.length > 1 || beforeParagraph ? '\u2028'.repeat(breaks.length) : breaks;
    }),
  ).join('\n\n');
}

export function paragraphsFromJsonText(text: string, current: Paragraph[]): Paragraph[] {
  if (!text && !current.length) return current;
  const paragraphs = text.replace(/\r\n?/g, '\n').split(/\n\n|\u2029/);
  return reconcileItems<Paragraph>(
    paragraphs.map(value => ({ text: value.replaceAll('\u2028', '\n') })), current, 'para',
  );
}

export function parseParagraphs(value: string, current: Paragraph[]): Paragraph[] {
  const texts = value.split(PARAGRAPH_BREAK);
  if (texts.length !== current.length) {
    return reconcileItems<Paragraph>(texts.map(text => ({ text })), current, 'para');
  }
  // При наборе сохраняем id и ссылки соседей без поиска по всему массиву.
  return texts.map((text, i) => current[i].text === text ? current[i] : { ...current[i], text });
}

export function pastedText(text: string): string {
  return text.replace(/\r\n?|\u2029/g, '\n')
    .replace(/\n(?:[ \t]*\n)*/g, PARAGRAPH_BREAK)
    .replace(/\u2028/g, '\n');
}

/** Браузер при слиянии div может переместить завершающий перенос за текст
 * соседнего абзаца. Разрывы удаляем как символы общей строки. */
export function breakDeletion(
  value: string,
  { start, end }: { start: number; end: number },
  backward: boolean,
) {
  if (start === end) {
    if (backward) start -= 1;
    else end += 1;
  }
  if (start < 0 || end > value.length) return;
  const removed = value.slice(start, end);
  if (removed.includes(PARAGRAPH_BREAK) || removed.includes('\n')) return { start, end };
}

export function typografParagraph(text: string): string {
  // Обычный typograf удаляет крайние и повторяющиеся переводы строк.
  return text.split('\n').map(typograf).join('\n');
}
