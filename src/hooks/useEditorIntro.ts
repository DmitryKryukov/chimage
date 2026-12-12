import { useLayoutEffect, useRef, type RefObject } from 'react';
import { COVER_TEXTURES, decodeCoverTexture } from '../utils/assets';
import { takeFirstVisit } from '../utils/editorIntro';

const INTRO_LOAD_TIMEOUT_MS = 4_000;

export function useEditorIntro(coverRef: RefObject<HTMLDivElement>) {
  const appRef = useRef<HTMLDivElement>(null);
  const firstVisit = useRef<boolean>();

  useLayoutEffect(() => {
    const app = appRef.current;
    const cover = coverRef.current;
    if (!app || !cover) return;

    // StrictMode повторяет эффект до первого кадра. Решение принимаем один раз.
    firstVisit.current ??= takeFirstVisit();
    const preview = import.meta.env.DEV && new URLSearchParams(location.search).get('intro') === '1';
    if (!firstVisit.current && !preview) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches) return;

    const controller = new AbortController();
    const { signal } = controller;
    const finish = () => {
      if (signal.aborted) return;
      controller.abort();
      clearTimeout(timeout);
      delete app.dataset.intro;
      app.style.removeProperty('--intro-depth');
      app.inert = false;
    };
    const play = () => {
      if (signal.aborted || app.dataset.intro !== 'loading') return;
      clearTimeout(timeout);
      if (document.hidden) {
        document.addEventListener('visibilitychange', play, { once: true, signal });
        return;
      }
      // Даже у длинного черновика край при повороте остаётся перед камерой.
      app.style.setProperty('--intro-depth', `${cover.offsetHeight * 2}px`);
      app.dataset.intro = 'playing';
      // Длительность и задержка живут только в CSS. Отмена тоже открывает редактор.
      const animations = app.querySelector('.sidebar')?.getAnimations() ?? [];
      void Promise.allSettled(animations.map(animation => animation.finished)).then(finish);
    };

    // Пока шаблон летит, курсор не должен включать наклон и подсветку полей.
    app.dataset.intro = 'loading';
    app.inert = true;
    app.addEventListener('animationstart', event => {
      if (event.animationName === 'intro-dock') app.inert = false;
    }, { signal });
    motion.addEventListener('change', finish, { signal });
    window.addEventListener('keydown', finish, { capture: true, signal });
    window.addEventListener('pointerdown', finish, { capture: true, signal });
    window.addEventListener('drop', finish, { capture: true, signal });

    // Если загрузка затянулась, открываем редактор без броска.
    const timeout = window.setTimeout(finish, INTRO_LOAD_TIMEOUT_MS);
    // Браузер выберет части Google Sans по unicode-range текста обложки.
    const fonts = document.fonts.load('16px "Google Sans"', cover.textContent ?? '');
    const images = Array.from(cover.querySelectorAll('img'), image => image.decode());
    const textures = COVER_TEXTURES.map(decodeCoverTexture);
    void Promise.allSettled([fonts, ...images, ...textures]).then(play);
    return finish;
  }, [coverRef]);

  return appRef;
}
