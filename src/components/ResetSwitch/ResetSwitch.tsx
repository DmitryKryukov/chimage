import { memo, useState } from 'react';
import { devRender } from '../../dev/renderProbe';
import { FigmaReset } from '../Icon/resetGlyph';
import './ResetSwitch.scss';

interface ResetSwitchProps {
  onReset: (all: boolean) => void;
}

/**
 * Сброс заголовка, картинки и текущего шаблона; ⌘-клик сбрасывает все шаблоны.
 * Выбранный шаблон в сегментеде сохраняется. Живёт в голове рядом с
 * режимом форм и переключением темы. Каждое нажатие прокручивает глиф на
 * полный оборот по часовой стрелке (номер нажатия работает ключом узла —
 * анимация перезапускается на каждый клик).
 */
export const ResetSwitch = memo(function ResetSwitch({ onReset }: ResetSwitchProps) {
  import.meta.env.DEV && devRender('ResetSwitch');
  const [spinCount, setSpinCount] = useState(0);

  return (
    <button
      className="reset-switch"
      type="button"
      onClick={(event) => {
        onReset(event.metaKey);
        setSpinCount((count) => count + 1);
      }}
      aria-label="Сбросить данные шаблона к начальным"
      title="Сбросить шаблон и заголовок · ⌘-клик — сбросить все шаблоны"
    >
      <span
        key={spinCount}
        className="reset-switch__icon reset-switch__icon--spin"
        aria-hidden="true"
      >
        <FigmaReset width={20} height={20} />
      </span>
    </button>
  );
});
