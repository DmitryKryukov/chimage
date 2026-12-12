/**
 * Словари данных для правил.
 *
 * Форк https://github.com/typograf/typograf (MIT), файлы `src/data.ts`,
 * `src/data/common.ts`, `src/data/ru.ts`.
 */

const data: Record<string, unknown> = {
    // Общие данные
    'common/char': 'a-z',
    'common/dash': '--?|‒|–|—', // --, &#8210, &ndash, &mdash
    'common/quote': '«‹»›„“‟”"',

    // Данные локали «ru»
    'ru/char': 'а-яё',
    'ru/dashBefore': '(^| |\\n)',
    'ru/dashAfter': '(?=[\u00A0 ,.?:!]|$)',
    'ru/dashAfterDe': '(?=[,.?:!]|[\u00A0 ][^А-ЯЁ]|$)',
    'ru/l': 'а-яёa-z',
    'ru/L': 'А-ЯЁA-Z',
    'ru/month': 'январь|февраль|март|апрель|май|июнь|июль|август|сентябрь|октябрь|ноябрь|декабрь',
    'ru/monthGenCase': 'января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря',
    'ru/monthPreCase': 'январе|феврале|марте|апреле|мае|июне|июле|августе|сентябре|октябре|ноябре|декабре',
    'ru/quote': {
        left: '«„‚',
        right: '»“‘',
        removeDuplicateQuotes: true,
    },
    'ru/shortMonth': 'янв|фев|мар|апр|ма[ейя]|июн|июл|авг|сен|окт|ноя|дек',
    'ru/shortWord': 'а|без|в|во|если|да|до|для|за|и|или|из|к|ко|как|ли|на|но|не|ни|о|об|обо|от|по|про|при|под|с|со|то|у',
    'ru/weekday': 'понедельник|вторник|среда|четверг|пятница|суббота|воскресенье',

    // Данные локали «en-US»: для смешанного текста
    'en-US/char': 'a-z',
    'en-US/quote': {
        left: '“‘“',
        right: '”’”',
    },
    'en-US/shortWord': 'a|an|and|as|at|bar|but|by|for|if|in|nor|not|of|off|on|or|out|per|pro|so|the|to|up|via|yet',
};

export type DataChar = string;
export type DataCommonQuote = string;
export type DataQuote = {
    left: string;
    right: string;
    spacing?: boolean | number;
    removeDuplicateQuotes?: true;
};

/** Получить данные для правил по ключу вида «локаль/ключ». */
export function getData(key: string): unknown {
    return data[key];
}

/** Положить данные для правил. */
export function setData(newData: Record<string, unknown>): void {
    Object.keys(newData).forEach((key) => {
        data[key] = newData[key];
    });
}
