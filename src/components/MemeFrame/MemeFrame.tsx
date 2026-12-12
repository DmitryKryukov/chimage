import { memo, useRef } from 'react';
import { useCoverImageImport } from '../../context/CoverContext';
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
  const importImage = useCoverImageImport();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { surfaceRef, hoverProps, foilRef } = useCardHover(image.mode === 'placeholder');

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return;
    try {
      await importImage(file);
    } catch (error: unknown) {
      console.error('Не удалось загрузить картинку:', error);
    }
  };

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
          void handleFile(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
    </CardLayout>
  );
});
