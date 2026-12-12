import { memo, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { devRender } from '../../dev/renderProbe';
import { Icon } from '../Icon/Icon';
import './ThemeSwitch.scss';

interface ThemeSwitchProps {
  theme: 'light' | 'dark';
  onToggle: () => void;
}

export const ThemeSwitch = memo(function ThemeSwitch({ theme, onToggle }: ThemeSwitchProps) {
  import.meta.env.DEV && devRender('ThemeSwitch');
  const toggle = (event: MouseEvent<HTMLButtonElement>) => {
    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onToggle();
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const origin = `${rect.left + rect.width / 2}px ${rect.top + rect.height / 2}px`;
    const root = document.documentElement;
    root.style.setProperty('--theme-origin', origin);
    const transition = document.startViewTransition(() => flushSync(onToggle));
    // Следующий клик может прервать текущую волну.
    void transition.ready.catch(() => {});
  };
  return (
    <button
      className="theme-switch"
      type="button"
      onClick={toggle}
      aria-label={theme === 'light' ? 'Включить тёмную тему' : 'Включить светлую тему'}
      title={theme === 'light' ? 'Тёмная тема' : 'Светлая тема'}
    >
      <span className="theme-switch__icon" aria-hidden="true">
        {/* Глиф следующей темы меняется вместе с палитрой внутри маски. */}
        <span
          className={`theme-switch__glyph${theme === 'light' ? ' theme-switch__glyph--active' : ''}`}
        >
          <Icon name="moon" size={20} />
        </span>
        <span
          className={`theme-switch__glyph${theme === 'dark' ? ' theme-switch__glyph--active' : ''}`}
        >
          <Icon name="sun" size={20} />
        </span>
      </span>
    </button>
  );
});
