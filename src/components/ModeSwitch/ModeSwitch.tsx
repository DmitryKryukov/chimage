import { memo } from 'react';
import { devRender } from '../../dev/renderProbe';
import { FigmaCodeFill, FigmaCodeStroke } from '../Icon/codeGlyphs';
import './ModeSwitch.scss';

interface ModeSwitchProps {
  /** JSON-режим включён? */
  isJson: boolean;
  /** Тема задаёт исходную заливку глифа (см. комментарий к выбору ниже). */
  theme: 'light' | 'dark';
  onToggle: () => void;
  onPrepare: () => void;
}

/**
 * Переключатель режима формы сайдбара: отдельные поля ↔ единый JSON.
 * Глиф инвертирует заливку: в светлой теме по умолчанию — филловая версия
 * (Figma 845:18023), при включённом JSON — строук (Figma 845:29085);
 * в тёмной теме наоборот — строук по умолчанию, филл при нажатии.
 * Обе иконки в векторе Figma приведены к одной геометрии 20×20.
 */
export const ModeSwitch = memo(function ModeSwitch({ isJson, theme, onToggle, onPrepare }: ModeSwitchProps) {
  import.meta.env.DEV && devRender('ModeSwitch');
  const isFilled = (theme === 'light') !== isJson;

  return (
    <button
      className="mode-switch"
      type="button"
      onClick={onToggle}
      onPointerEnter={onPrepare}
      onFocus={onPrepare}
      aria-pressed={isJson}
      aria-label={isJson ? 'Переключить на режим полей' : 'Переключить на режим JSON'}
      title={isJson ? 'Режим полей' : 'Режим JSON'}
    >
      <span className="mode-switch__icon" aria-hidden="true">
        {/* Оба глифа стопкой в сетке: смена — кросс-фейд через блюр
            (как в .theme-switch, см. mixin glyph-swap). */}
        <span className={`mode-switch__glyph${isFilled ? ' mode-switch__glyph--active' : ''}`}>
          <FigmaCodeFill width={20} height={20} />
        </span>
        <span className={`mode-switch__glyph${isFilled ? '' : ' mode-switch__glyph--active'}`}>
          <FigmaCodeStroke width={20} height={20} />
        </span>
      </span>
    </button>
  );
});
