import { useLayoutEffect, useRef, type RefObject } from 'react';
import { COVER_TEXTURES, decodeAsset, fontsReady } from '../utils/assets';
import { takeFirstVisit } from '../utils/editorIntro';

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
      delete app.dataset.intro;
      app.style.removeProperty('--intro-depth');
      app.inert = false;
    };
    const play = () => {
      if (signal.aborted || app.dataset.intro !== 'loading') return;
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

    // Бросок — только когда карточка целиком готова к отрисовке: шрифты,
    // картинка кота и все текстуры лежат в декодированном виде, иначе
    // подгрузка рвёт поворот посреди анимации. Отказ ассета — тоже готовность,
    // а если сеть встанет намертво, первый клик или клавиша открывают
    // редактор сразу, без анимации.
    const images = Array.from(cover.querySelectorAll('img'), image => image.decode());
    const textures = [...COVER_TEXTURES, 'holo-engraving-mask.webp']
      .map(name => decodeAsset(`./assets/${name}`));
    void Promise.allSettled([fontsReady(), ...images, ...textures]).then(play);
    return finish;
  }, [coverRef]);

  return appRef;
}
