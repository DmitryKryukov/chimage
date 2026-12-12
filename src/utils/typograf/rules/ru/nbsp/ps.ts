import type { TypografRule } from '../../../types';
import { privateLabel } from '../../../consts';

export const psRule: TypografRule = {
    name: 'ru/nbsp/ps',
    handler(text) {
        const re = new RegExp(`(^|\\s|${privateLabel})[pз]\\.[ \u00A0]?([pз]\\.[ \u00A0]?)?[sы]\\.:? `, 'gim');

        return text.replace(re, function(_0, $1, $2) {
            return $1 + ($2 ? 'P.\u00A0P.\u00A0S. ' : 'P.\u00A0S. ');
        });
    },
};
