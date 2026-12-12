import { useCallback, useLayoutEffect, useState } from 'react';

export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'chimage-editor-theme';

export function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (root.dataset.theme !== theme) {
      // Новый снимок для круглой маски должен содержать конечные цвета и
      // глифы. Отключаем переходы только на один пересчёт стилей.
      root.setAttribute('data-theme-swap', '');
      root.dataset.theme = theme;
      void root.offsetWidth;
      root.removeAttribute('data-theme-swap');
    }
    const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (themeColor) themeColor.content = getComputedStyle(root).getPropertyValue('--app-bg').trim();

    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Если хранилище недоступно, тема живёт в текущей вкладке.
    }
  }, [theme]);

  const toggle = useCallback(() => {
    setTheme((current) => (current === 'light' ? 'dark' : 'light'));
  }, []);

  return [theme, toggle];
}
