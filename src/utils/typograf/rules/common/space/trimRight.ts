import type { TypografRule } from '../../../types';
export const trimRightRule: TypografRule = {
    name: 'common/space/trimRight',
    index: '-3',
    live: false,
    handler: (text) => text.replace(/[\s\uFEFF\xA0]+$/g, ''),
};
