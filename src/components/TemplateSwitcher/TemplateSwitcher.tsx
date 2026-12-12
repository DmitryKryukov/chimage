import { memo } from 'react';
import type { CoverType } from '../../types/cover';
import './TemplateSwitcher.scss';
import { devRender } from '../../dev/renderProbe';
import { useSegmentedThumb } from '../../hooks/useSegmentedThumb';

interface TemplateSwitcherProps {
  value: CoverType;
  onChange: (value: CoverType) => void;
}

const OPTIONS: Array<{ value: CoverType; label: string }> = [
  { value: 'list', label: 'Буллиты' },
  { value: 'plaintext', label: 'Плейнтекст' },
  { value: 'tagline', label: 'Таглайн' },
];

export const TemplateSwitcher = memo(function TemplateSwitcher({ value, onChange }: TemplateSwitcherProps) {
  import.meta.env.DEV && devRender('TemplateSwitcher');
  const activeIndex = OPTIONS.findIndex((option) => option.value === value);
  // Панель сегмента живая (пружинит при переключении, тянется указателем) —
  // движение целиком в useSegmentedThumb и mixin'е segmented-thumb.
  const { trackRef, thumbRef, trackProps, select } = useSegmentedThumb({
    index: activeIndex,
    count: OPTIONS.length,
    onIndexChange: (next) => onChange(OPTIONS[next].value),
  });

  return (
    <div
      className="template-switcher"
      role="radiogroup"
      aria-label="Тип обложки"
      ref={trackRef}
      {...trackProps}
    >
      {/* Панель — рамка с клоном подписей: активный текст обрезается её
          формой, а под панелью лежат неактивные подписи сегментов. */}
      <span className="template-switcher__thumb" ref={thumbRef} aria-hidden="true">
        <span className="template-switcher__thumb-shift">
          <span className="template-switcher__thumb-labels">
            {OPTIONS.map((option) => (
              <span key={option.value} className="template-switcher__thumb-label">
                {option.label}
              </span>
            ))}
          </span>
        </span>
      </span>
      {OPTIONS.map((option, optionIndex) => (
        <button
          key={option.value}
          className={`template-switcher__option${
            option.value === value ? ' template-switcher__option--active' : ''
          }`}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          tabIndex={option.value === value ? 0 : -1}
          onClick={() => select(optionIndex)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
});
