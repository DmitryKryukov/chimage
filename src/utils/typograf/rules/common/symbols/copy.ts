import type { TypografRule } from '../../../types';
import { replace } from '../../../helpers';

export const copyRule: TypografRule = {
    name: 'common/symbols/copy',
    handler(text) {
        return replace(text, [
            [/\(r\)/gi, '®'],
            [/(copyright )?\((c|с)\)/gi, '©'],
            [/\(tm\)/gi, '™']
        ]);
    },
};
