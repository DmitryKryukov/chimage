import type { CoverState } from '../types/cover';
import { bullet, paragraph, taglineItem } from '../utils/id';
import { typografCover } from '../utils/coverTypography';
import { SAMPLE_IMAGE_SRC } from '../utils/image';

/** Стартовое содержимое — текст из макета Figma. */
const defaults: CoverState = {
  type: 'list',
  title: 'Wasabi DS · 1.0.0',
  list: {
    items: [
      bullet('Core:', 'trimmed-иконки, обновление токенов'),
      bullet(
        'UIKit:',
        'работы по InputPhone, саббренды в Checkbox, интерактивность кастом-блоков в ListItemView',
      ),
      bullet(
        'SwiftUI:',
        'актуализация ButtonView и TabBar, оптимизация Shimmering, правки RTL для RangeSliderView',
      ),
      bullet('Design:', 'обновление стикерпака и иллюстраций'),
    ],
  },
  plaintext: {
    subheaderEnabled: false,
    subheader: '',
    paragraphs: [
      paragraph(
        'Обновления компонентов: DetailListItem, CounterNotification, SectionHeader, PullToRefresh, Checkbox.',
      ),
      paragraph('Новые иконки.'),
      paragraph('RTL: Icons, InputPrice, Bottom sheet.'),
      paragraph('Миграция, типографика, исправление багов и многое другое…'),
    ],
  },
  tagline: {
    // Пункт — «заголовок и текст» (напр. «Core: главное изменение релиза»).
    // Список растёт кнопкой «Добавить таглайн».
    items: [
      taglineItem('Core:', 'Изменение короткой строкой, обычно какие-то хот-фиксы, реверт апдейтов и т.п.'),
    ],
  },
  image: {
    mode: 'upload',
    src: SAMPLE_IMAGE_SRC,
    platform: 'android',
  },
};

/** Все конструкции типографируются, включая неактивные при запуске. */
export const initialCoverState: CoverState = {
  ...typografCover(defaults),
  plaintext: typografCover({ ...defaults, type: 'plaintext' }).plaintext,
  tagline: typografCover({ ...defaults, type: 'tagline' }).tagline,
};
