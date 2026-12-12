import type { TypografRule } from '../../../types';
export const nnRule: TypografRule = {
    name: 'ru/symbols/NN',
    handler(text) {
        return text.replace(/№№/g, '№');
    },
};
