import type { TypografRule } from '../../../types';
export const delBetweenExclamationMarksRule: TypografRule = {
    name: 'common/space/delBetweenExclamationMarks',
    handler(text) {
        return text.replace(/([!?]) (?=[!?])/g, '$1');
    },
};
