import type { TypografRule } from '../../../types';
import { replace } from '../../../helpers';

export const arrowRule: TypografRule = {
    name: 'common/symbols/arrow',
    handler(text) {
        return replace(text, [
            [/(^|[^-])->(?!>)/g, '$1→'],
            [/(^|[^<])<-(?!-)/g, '$1←']
        ]);
    },
};
