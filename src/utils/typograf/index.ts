/**
 * Типограф для простого текста.
 *
 * Форк https://github.com/typograf/typograf (MIT, © Денис Селезнёв) —
 * ядро (`src/main.ts`, `src/rules/index.ts`) и правила для текста без HTML.
 * Структура папки повторяет upstream, чтобы изменения было легко переносить.
 */
import { getData } from './data';
import { deepCopy, hideUrls, removeCR, showUrls } from './helpers';
import { rules as defaultRules } from './rules';
import type { TypografContext, TypografExecutePrefs, TypografRuleInternal } from './types';

export type { TypografContext, TypografExecutePrefs, TypografRule, TypografRuleInternal } from './types';

/** Настройки типографа. */
export interface TypografOptions {
    /** Локаль правил: 'ru' или ['ru', 'en-US'] для смешанного текста. */
    locale?: string | string[];
    /** Включить правила (имя или маска вида 'common/nbsp/*'). */
    enableRule?: string | string[];
    /** Выключить правила (имя или маска вида 'common/nbsp/*'). */
    disableRule?: string | string[];
}

/** Мини-движок типографирования: прогоняет правила по тексту. */
export class Typograf {
    private readonly locales: string[];
    private readonly rules: TypografRuleInternal[];
    private readonly enabledRules: Record<string, boolean> = {};

    constructor(options: TypografOptions = {}) {
        this.locales = Array.isArray(options.locale) ? options.locale : [options.locale ?? 'ru'];
        this.rules = defaultRules
            .map((rule) => ({ ...rule, settings: deepCopy(rule.settings) }))
            .sort((a, b) => a.index - b.index);
        this.rules.forEach((rule) => {
            this.enabledRules[rule.name] = rule.enabled;
        });

        if (options.disableRule) {
            this.disableRule(options.disableRule);
        }
        if (options.enableRule) {
            this.enableRule(options.enableRule);
        }
    }

    /** Типографировать текст. */
    public execute(text: string, prefs?: TypografExecutePrefs): string {
        if (!text) {
            return '';
        }

        const locales = prefs?.locale ?
            (Array.isArray(prefs.locale) ? prefs.locale : [prefs.locale]) :
            this.locales;

        const guarded = hideUrls(removeCR(text));

        const context: TypografContext = {
            text: guarded.text,
            prefs: { locale: locales },
            getData: (key: string) => {
                // Как в upstream: 'char' собирается по всем локалям, остальное — по первой.
                return key === 'char' ?
                    locales.map((locale) => getData(locale + '/' + key) ?? '').join('') :
                    getData(locales[0] + '/' + key);
            },
        };

        this.rules.forEach((rule) => {
            if ((rule.locale === 'common' || rule.locale === locales[0]) && this.isEnabledRule(rule.name)) {
                context.text = rule.handler(context.text, rule.settings, context);
            }
        });

        return showUrls(context.text, guarded.urls);
    }

    /** Включено ли правило. */
    public isEnabledRule(ruleName: string): boolean {
        return this.enabledRules[ruleName] !== false;
    }

    /** Включить правило или группу правил. */
    public enableRule(ruleName: string | string[]): void {
        this.setRuleEnabled(ruleName, true);
    }

    /** Выключить правило или группу правил. */
    public disableRule(ruleName: string | string[]): void {
        this.setRuleEnabled(ruleName, false);
    }

    /** Настройка правила. */
    public getSetting(ruleName: string, setting: string): unknown {
        const rule = this.rules.find((item) => item.name === ruleName);
        const settings = rule?.settings as Record<string, unknown> | undefined;

        return settings ? settings[setting] : undefined;
    }

    /** Изменить настройку правила. */
    public setSetting(ruleName: string, setting: string, value: unknown): void {
        const rule = this.rules.find((item) => item.name === ruleName);
        const settings = rule?.settings as Record<string, unknown> | undefined;

        if (settings) {
            settings[setting] = value;
        }
    }

    private setRuleEnabled(ruleName: string | string[], enabled: boolean): void {
        const names = Array.isArray(ruleName) ? ruleName : [ruleName];

        names.forEach((name) => {
            if (!name) {
                return;
            }

            if (name.search(/\*/) !== -1) {
                const re = new RegExp(name
                    .replace(/\//g, '\\/')
                    .replace(/\*/g, '.*'));

                this.rules.forEach((rule) => {
                    if (re.test(rule.name)) {
                        this.enabledRules[rule.name] = enabled;
                    }
                });
            } else {
                this.enabledRules[name] = enabled;
            }
        });
    }
}

const defaultTypograf = new Typograf();

/**
 * Типографировать текст: неразрывные пробелы, кавычки-ёлочки, тире,
 * многоточие и другие мелкие правила типографики.
 *
 * Правила — форк typograf (https://github.com/typograf/typograf, MIT).
 */
export function typograf(text: string): string {
    return defaultTypograf.execute(text);
}
