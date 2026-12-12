import type { TypografRule } from '../../../types';
export const afterParagraphMarkRule: TypografRule = {
    name: 'common/nbsp/afterParagraphMark',
    handler(text) {
        return text.replace(/¶ ?(?=\d)/g, '¶\u00A0');
    },
};
