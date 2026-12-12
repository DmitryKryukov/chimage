import { memo } from 'react';
import type { Platform } from '../../types/cover';
import './PlatformSelect.scss';
import { devRender } from '../../dev/renderProbe';
import { radioNavigation } from '../../utils/radioNavigation';

interface PlatformSelectProps {
  value: Platform;
  onChange: (value: Platform) => void;
}

const OPTIONS: Array<{ value: Platform; label: string; src: string }> = [
  { value: 'android', label: 'Android', src: './placeholders/android.webp' },
  { value: 'ios', label: 'iOS', src: './placeholders/ios.webp' },
  { value: 'web', label: 'Web', src: './placeholders/web.webp' },
];

export const PlatformSelect = memo(function PlatformSelect({ value, onChange }: PlatformSelectProps) {
  import.meta.env.DEV && devRender('PlatformSelect');
  return (
    <div
      className="platform-select"
      role="radiogroup"
      aria-label="Плейсхолдер платформы"
      onKeyDown={radioNavigation(OPTIONS.findIndex(option => option.value === value), OPTIONS.length,
        next => onChange(OPTIONS[next].value))}
    >
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          className={`platform-select__option${
            option.value === value ? ' platform-select__option--active' : ''
          }`}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          tabIndex={option.value === value ? 0 : -1}
          onClick={() => onChange(option.value)}
        >
          <img className="platform-select__thumb" src={option.src} alt="" />
          <span className="platform-select__label">{option.label}</span>
        </button>
      ))}
    </div>
  );
});
