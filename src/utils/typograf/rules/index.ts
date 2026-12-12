/**
 * Реестр правил типографа.
 *
 * Форк https://github.com/typograf/typograf (MIT), файл `src/rules/index.ts`.
 * Порядок списка повторяет `docs/RULES_SORTED.ru.md` upstream: при равных
 * индексах правила выполняются в порядке перечисления.
 *
 * Не форкались (не нужны для простого текста обложек): `common/html/*`,
 * `common/punctuation/quoteLink`, `common/nbsp/nowrap`, `common/nbsp/replaceNbsp`,
 * `ru/optalign/*`, `ru/date/*`, `ru/money/*`, `ru/other/*`, а также выключенные
 * в upstream `common/nbsp/afterNumber`, `common/number/digitGrouping`,
 * `common/other/repeatWord`, `common/space/delLeadingBlanks`,
 * `common/space/insertFinalNewline`, `ru/dash/de`.
 */
import { deepCopy } from '../helpers';
import type { TypografRule, TypografRuleInternal } from '../types';

import { delBOMRule } from './common/other/delBOM';

import { arrowRule } from './common/symbols/arrow';
import { cfRule } from './common/symbols/cf';
import { copyRule } from './common/symbols/copy';
import { nnRule } from './ru/symbols/NN';

import { fractionRule } from './common/number/fraction';
import { mathSignsRule } from './common/number/mathSigns';
import { timesRule } from './common/number/times';
import { commaRule } from './ru/number/comma';
import { ordinalsRule } from './ru/number/ordinals';

import { replaceTabRule } from './common/space/replaceTab';
import { trimLeftRule } from './common/space/trimLeft';
import { delTrailingBlanksRule } from './common/space/delTrailingBlanks';
import { trimRightRule } from './common/space/trimRight';
import { delRepeatNRule } from './common/space/delRepeatN';
import { delRepeatSpaceRule } from './common/space/delRepeatSpace';
import { afterColonRule } from './common/space/afterColon';
import { afterCommaRule } from './common/space/afterComma';
import { afterExclamationMarkRule } from './common/space/afterExclamationMark';
import { afterQuestionMarkRule } from './common/space/afterQuestionMark';
import { afterSemicolonRule } from './common/space/afterSemicolon';
import { beforeBracketRule } from './common/space/beforeBracket';
import { bracketRule } from './common/space/bracket';
import { delBeforeDotRule } from './common/space/delBeforeDot';
import { delBeforePercentRule } from './common/space/delBeforePercent';
import { delBeforePunctuationRule } from './common/space/delBeforePunctuation';
import { delBetweenExclamationMarksRule } from './common/space/delBetweenExclamationMarks';
import { squareBracketRule } from './common/space/squareBracket';
import { afterHellipRule } from './ru/space/afterHellip';
import { yearRule as spaceYearRule } from './ru/space/year';

import { mainRule as dashMainRule } from './ru/dash/main';
import { centuriesRule as dashCenturiesRule } from './ru/dash/centuries';
import { daysMonthRule } from './ru/dash/daysMonth';
import { decadeRule } from './ru/dash/decade';
import { directSpeechRule } from './ru/dash/directSpeech';
import { izpodRule } from './ru/dash/izpod';
import { izzaRule } from './ru/dash/izza';
import { kaRule } from './ru/dash/ka';
import { kaktoRule } from './ru/dash/kakto';
import { koeRule } from './ru/dash/koe';
import { monthRule } from './ru/dash/month';
import { surnameRule } from './ru/dash/surname';
import { takiRule } from './ru/dash/taki';
import { timeRule } from './ru/dash/time';
import { toRule } from './ru/dash/to';
import { weekdayRule } from './ru/dash/weekday';
import { yearsRule as dashYearsRule } from './ru/dash/years';

import { apostropheRule } from './common/punctuation/apostrophe';
import { delDoublePunctuationRule } from './common/punctuation/delDoublePunctuation';
import { hellipRule } from './common/punctuation/hellip';
import { quoteRule } from './common/punctuation/quote';
import { anoRule } from './ru/punctuation/ano';
import { exclamationRule } from './ru/punctuation/exclamation';
import { hellipQuestionRule } from './ru/punctuation/hellipQuestion';
import { exclamationQuestionRule } from './ru/punctuation/exclamationQuestion';

import { afterParagraphMarkRule } from './common/nbsp/afterParagraphMark';
import { hyphenRule } from './common/nbsp/hyphen';
import { afterSectionMarkRule } from './common/nbsp/afterSectionMark';
import { afterShortWordRule } from './common/nbsp/afterShortWord';
import { afterShortWordByListRule } from './common/nbsp/afterShortWordByList';
import { beforeShortLastNumberRule } from './common/nbsp/beforeShortLastNumber';
import { beforeShortLastWordRule } from './common/nbsp/beforeShortLastWord';
import { dpiRule } from './common/nbsp/dpi';
import { abbrRule } from './ru/nbsp/abbr';
import { addrRule } from './ru/nbsp/addr';
import { afterNumberSignRule } from './ru/nbsp/afterNumberSign';
import { centuriesRule as nbspCenturiesRule } from './ru/nbsp/centuries';
import { dayMonthRule } from './ru/nbsp/dayMonth';
import { initialsRule } from './ru/nbsp/initials';
import { mlnRule } from './ru/nbsp/mln';
import { oooRule } from './ru/nbsp/ooo';
import { pageRule } from './ru/nbsp/page';
import { psRule } from './ru/nbsp/ps';
import { rubleKopekRule } from './ru/nbsp/rubleKopek';
import { seeRule } from './ru/nbsp/see';
import { yearRule as nbspYearRule } from './ru/nbsp/year';
import { beforeParticleRule } from './ru/nbsp/beforeParticle';
import { mRule } from './ru/nbsp/m';
import { yearsRule as nbspYearsRule } from './ru/nbsp/years';

import { switchingKeyboardLayoutRule } from './ru/typo/switchingKeyboardLayout';

/** Порядок групп правил — как в `src/groupIndexes.ts` upstream. */
const groupIndexes: Record<string, number> = {
    symbols: 110,
    number: 150,
    space: 210,
    dash: 310,
    punctuation: 410,
    nbsp: 510,
    money: 710,
    date: 810,
    other: 910,
    optalign: 1010,
    typo: 1110,
    html: 1210,
};

function getRuleIndex(rule: { name: string; index?: string | number }): number {
    if (typeof rule.index === 'number') {
        return rule.index;
    }

    const [, group] = rule.name.split('/');
    const groupIndex = groupIndexes[group] ?? 0;

    return typeof rule.index === 'string' ? groupIndex + parseInt(rule.index, 10) : groupIndex;
}

/** Стирает тип настроек правила и готовит его к выполнению ядром. */
function define<T>(rule: TypografRule<T>): TypografRuleInternal {
    const [locale] = rule.name.split('/');

    return {
        name: rule.name,
        locale,
        index: getRuleIndex(rule),
        enabled: rule.disabled !== true,
        settings: deepCopy(rule.settings),
        handler: (text, settings, context) => rule.handler(text, settings as T, context),
    };
}

/** Готовые к выполнению правила в порядке типографирования. */
export const rules: TypografRuleInternal[] = [
    define(delBOMRule),

    define(arrowRule),
    define(cfRule),
    define(copyRule),
    define(nnRule),

    define(fractionRule),
    define(mathSignsRule),
    define(timesRule),
    define(commaRule),
    define(ordinalsRule),

    define(replaceTabRule),
    define(trimLeftRule),
    define(delTrailingBlanksRule),
    define(trimRightRule),
    define(delRepeatNRule),
    define(delRepeatSpaceRule),
    define(afterColonRule),
    define(afterCommaRule),
    define(afterExclamationMarkRule),
    define(afterQuestionMarkRule),
    define(afterSemicolonRule),
    define(beforeBracketRule),
    define(bracketRule),
    define(delBeforeDotRule),
    define(delBeforePercentRule),
    define(delBeforePunctuationRule),
    define(delBetweenExclamationMarksRule),
    define(squareBracketRule),
    define(afterHellipRule),
    define(spaceYearRule),

    define(dashMainRule),
    define(dashCenturiesRule),
    define(daysMonthRule),
    define(decadeRule),
    define(directSpeechRule),
    define(izpodRule),
    define(izzaRule),
    define(kaRule),
    define(kaktoRule),
    define(koeRule),
    define(monthRule),
    define(surnameRule),
    define(takiRule),
    define(timeRule),
    define(toRule),
    define(weekdayRule),
    define(dashYearsRule),

    define(apostropheRule),
    define(delDoublePunctuationRule),
    define(hellipRule),
    define(quoteRule),
    define(anoRule),
    define(exclamationRule),
    define(hellipQuestionRule),
    define(exclamationQuestionRule),

    define(afterParagraphMarkRule),
    define(afterSectionMarkRule),
    define(afterShortWordRule),
    define(afterShortWordByListRule),
    define(beforeShortLastNumberRule),
    define(beforeShortLastWordRule),
    define(dpiRule),
    define(abbrRule),
    define(addrRule),
    define(afterNumberSignRule),
    define(nbspCenturiesRule),
    define(dayMonthRule),
    define(initialsRule),
    define(mlnRule),
    define(oooRule),
    define(pageRule),
    define(psRule),
    define(rubleKopekRule),
    define(seeRule),
    define(nbspYearRule),
    define(beforeParticleRule),
    define(mRule),
    define(nbspYearsRule),

    define(switchingKeyboardLayoutRule),
    define(hyphenRule),
];
