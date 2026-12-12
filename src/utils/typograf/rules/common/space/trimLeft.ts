import type { TypografRule } from '../../../types';
export const trimLeftRule: TypografRule = {
    name: 'common/space/trimLeft',
    index: '-4',
    handler: (text) => text.replace(/^[\s\uFEFF\xA0]+/g, ''),
};
