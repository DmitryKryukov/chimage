/**
 * Хелперы для правил.
 *
 * Форк https://github.com/typograf/typograf (MIT), файлы `src/helpers/*.ts`.
 */
import { privateLabel } from './consts';

/** Повторить символ `count` раз. */
export function repeat(symbol: string, count: number): string {
    let result = '';
    for (; ;) {
        if ((count & 1) === 1) {
            result += symbol;
        }
        count >>>= 1;
        if (count === 0) {
            break;
        }
        symbol += symbol;
    }

    return result;
}

/** Последовательно выполнить пары «регулярное выражение — замена». */
export function replace(text: string, re: [RegExp, string][]): string {
    for (let i = 0; i < re.length; i++) {
        text = text.replace(re[i][0], re[i][1]);
    }

    return text;
}

/** Является ли символ цифрой. */
export function isDigit(symbol: string): boolean {
    return symbol.search(/\d/) > -1;
}

/** Глубокая копия простых объектов (настройки правил). */
export function deepCopy<T>(obj: T): T {
    return (obj === undefined || obj === null) ? obj : JSON.parse(JSON.stringify(obj)) as T;
}

/** Привести переводы строк к виду «\n»: «\r\n», «\r» → «\n». */
export function removeCR(text: string): string {
    return text.replace(/\r\n?/g, '\n');
}

/**
 * Спрятать URL за служебные метки, чтобы правила их не ломали.
 *
 * Форк https://github.com/typograf/typograf (MIT), очередь
 * `hide-safe-tags-url` и `privateLabel`-метки из `src/safeTags.ts`.
 */
export function hideUrls(text: string): { text: string; urls: Record<string, string> } {
    const urls: Record<string, string> = {};
    let counter = 0;

    const regExpUrl = new RegExp('(https?|file|ftp)://([a-zA-Z0-9/+-=%&:_.~?]+[a-zA-Z0-9#+]*)', 'g');
    const guarded = text.replace(regExpUrl, (match) => {
        const label = privateLabel + 'tf' + counter++ + privateLabel;
        urls[label] = match;

        return label;
    });

    return { text: guarded, urls };
}

/** Вернуть URL на место текста после типографирования. */
export function showUrls(text: string, urls: Record<string, string>): string {
    const re = new RegExp(privateLabel + 'tf\\d+' + privateLabel, 'g');

    return text.replace(re, (label) => urls[label] ?? label);
}
