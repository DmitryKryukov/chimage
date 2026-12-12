import { memo } from 'react';
import './Toggle.scss';
import { devRender } from '../../dev/renderProbe';

interface ToggleProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export const Toggle = memo(function Toggle({ label, checked, onChange }: ToggleProps) {
  import.meta.env.DEV && devRender('Toggle');
  return (
    // Весь ряд — это label: клик в любой точке (слева текст, справа в
    // конце переключатель) включает/выключает чекбокс.
    <label className="toggle">
      <input
        className="toggle__input"
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="toggle__label">{label}</span>
      <span className="toggle__track">
        <span className="toggle__thumb" />
      </span>
    </label>
  );
});
