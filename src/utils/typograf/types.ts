/**
 * Типы ядра типографа.
 *
 * Форк https://github.com/typograf/typograf (MIT), файл `src/main.ts`:
 * упрощён до обработки простого текста — без HTML, безопасных тегов
 * и сущностей.
 */

/** Настройки запуска правил. */
export interface TypografPrefs {
    locale: string[];
}

/** Настройки отдельного запуска `execute`. */
export interface TypografExecutePrefs {
    locale?: string | string[];
}

/** Контекст выполнения правил. */
export interface TypografContext {
    text: string;
    prefs: TypografPrefs;

    /** Данные текущей локали ('char', 'shortWord', 'quote' и т. д.). */
    getData: (key: string) => unknown;
}

/** Правило типографа. Имя в формате «локаль/группа/название». */
export interface TypografRule<T = Record<string, unknown>> {
    name: string;
    handler: (text: string, settings: T, context: TypografContext) => string;
    queue?: string;
    index?: string | number;
    disabled?: boolean;
    live?: boolean;
    settings?: T;
}

/** Правило после подготовки ядром. */
export interface TypografRuleInternal {
    name: string;
    handler: (text: string, settings: unknown, context: TypografContext) => string;
    settings: unknown;
    index: number;
    enabled: boolean;
    locale: string;
}
