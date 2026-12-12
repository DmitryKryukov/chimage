import type { TypografRule } from '../../../types';
export const squareBracketRule: TypografRule = {
    name: 'common/space/squareBracket',
    handler(text) {
        return text
            .replace(/(\[) +/g, '[')
            .replace(/ +\]/g, ']');
    },
};
