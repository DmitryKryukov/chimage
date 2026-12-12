import type { TypografRule } from '../../../types';
import { replace } from '../../../helpers';

export const mathSignsRule: TypografRule = {
    name: 'common/number/mathSigns',
    handler(text) {
        return replace(text, [
            [/!=/g, '≠'],
            [/<=/g, '≤'],
            [/(^|[^=])>=/g, '$1≥'],
            [/<=>/g, '⇔'],
            [/<</g, '≪'],
            [/>>/g, '≫'],
            [/~=/g, '≅'],
            [/(^|[^+])\+-/g, '$1±']
        ]);
    }
};
