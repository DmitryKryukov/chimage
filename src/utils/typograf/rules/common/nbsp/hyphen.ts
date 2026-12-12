import type { TypografRule } from '../../../types';

/** После правил тире и диапазонов заменяем оставшиеся дефисы на неразрывные. */
export const hyphenRule: TypografRule = {
    name: 'common/nbsp/hyphen',
    index: 1510,
    handler: (text) => text.replace(/[-\u2010]/g, '\u2011'),
};
