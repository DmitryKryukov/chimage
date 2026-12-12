import { memo } from 'react';
import { useCoverActions } from '../../context/CoverContext';
import { devRender } from '../../dev/renderProbe';
import { InlineText } from '../InlineText/InlineText';

/** Заголовок релиза: Google Sans Bold 90px со свечением «выдавливания» точек. */
export const CoverTitle = memo(function CoverTitle({ title }: { title: string }) {
  import.meta.env.DEV && devRender('CoverTitle');
  const { setTitle } = useCoverActions();

  return (
    <InlineText
      className="cover-title__text"
      fieldId="title"
      value={title}
      onChange={setTitle}
      placeholder="Заголовок релиза"
      ariaLabel="Заголовок обложки"
    />
  );
});
