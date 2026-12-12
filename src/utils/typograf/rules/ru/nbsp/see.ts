import type { TypografRule } from '../../../types';
import { privateLabel } from '../../../consts';

export const seeRule: TypografRule = {
    name: 'ru/nbsp/see',
    handler(text) {
        const re = new RegExp(`(^|\\s|${privateLabel}|\\()(см|им)\\.[ \u00A0]?([а-яё0-9a-z]+)([\\s.,?!]|$)`, 'gi');

        return text.replace(re, function(_0, $1, $2, $3, $4) {
            return ($1 === '\u00A0' ? ' ' : $1) + $2 + '.\u00A0' + $3 + $4;
        });
    },
};
