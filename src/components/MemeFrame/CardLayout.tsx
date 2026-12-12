import type { HTMLAttributes, ReactNode, Ref } from 'react';
import type { ImageState } from '../../types/cover';

interface CardLayoutProps {
  image: ImageState;
  hoverProps?: HTMLAttributes<HTMLDivElement>;
  surfaceRef?: Ref<HTMLDivElement>;
  cardProps?: HTMLAttributes<HTMLDivElement>;
  foil?: ReactNode;
  glare?: ReactNode;
  children?: ReactNode;
}

/** Слои макета. Только редактор передаёт блики, обработчики и поле загрузки. */
export function CardLayout({ image, hoverProps, surfaceRef, cardProps, foil, glare, children }: CardLayoutProps) {
  return (
    <div className="meme-frame">
      <div className="meme-frame__hit-area" {...hoverProps}>
        <div className="meme-frame__surface" ref={surfaceRef}>
          <div className="meme-frame__bg" />
          <div className="meme-card" {...cardProps}>
            {image.mode === 'placeholder' ? (
              <>
                <div className="meme-card__placeholder" role="img" aria-label="Плейсхолдер платформы">
                  <div className="meme-card__placeholder-bg-plane">
                    <img className="meme-card__placeholder-bg" src="./assets/placeholder-bg.webp" alt="" draggable={false} />
                    {foil}
                  </div>
                </div>
                <div className={`meme-card__logo-plane meme-card__logo-plane--${image.platform}`} aria-hidden="true">
                  <img className="meme-card__placeholder-logo" src={`./assets/placeholder-logo-${image.platform}.webp`}
                    alt="" draggable={false} />
                </div>
              </>
            ) : (
              <>
                {image.src ? (
                  <img className="meme-card__image" src={image.src} alt="Картинка мема" draggable={false} />
                ) : (
                  <div className="meme-card__image meme-card__image--empty" />
                )}
                {foil}
              </>
            )}
            <div className="meme-card__foil" />
            <div className="meme-card__foil meme-card__foil--difference" />
            {glare}
          </div>
          <div className="meme-frame__tilt" />
        </div>
      </div>
      {children}
    </div>
  );
}
