import { memo, useRef } from 'react';
import { useCoverFileImport } from '../../context/CoverContext';
import type { ImageState } from '../../types/cover';
import { devRender } from '../../dev/renderProbe';
import { useCardHover } from '../../hooks/useCardHover';
import { HoloFoil, HoloGlare } from '../HoloFoil/HoloFoil';
import { CardLayout } from './CardLayout';
import './CardMotion.scss';

/**
 * Правая колонка: повёрнутая карточка с картинкой.
 * Внутри — картинка, базовая фактура макета и интерактивная голографическая фольга.
 * Мемо по снимку картинки: ввод текста не перерисовывает слои карточки.
 */
export const MemeFrame = memo(function MemeFrame({ image }: { image: ImageState }) {
  import.meta.env.DEV && devRender('MemeFrame');
  const { importImage } = useCoverFileImport();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { surfaceRef, hoverProps, foilRef } = useCardHover(image.mode === 'placeholder');

  return (
    <CardLayout
      image={image}
      hoverProps={hoverProps}
      surfaceRef={surfaceRef}
      foil={<HoloFoil foilRef={foilRef} />}
      glare={<HoloGlare />}
      cardProps={{
        role: 'button',
        tabIndex: 0,
        title: 'Заменить картинку',
        onClick: () => inputRef.current?.click(),
        onKeyDown: event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            inputRef.current?.click();
          }
        },
      }}
    >
      <input
        ref={inputRef}
        className="meme-frame__input"
        type="file"
        accept="image/*"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void importImage(file);
          event.target.value = '';
        }}
      />
    </CardLayout>
  );
});
