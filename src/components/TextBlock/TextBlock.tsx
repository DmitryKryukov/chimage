import { memo } from 'react';
import type { CoverTextSlice } from '../../context/CoverContext';
import type { CoverType } from '../../types/cover';
import { useCoverEntities } from '../../hooks/useCoverEntities';
import { devRender } from '../../dev/renderProbe';
import { CoverEntity } from '../CoverEntity/CoverEntity';
import { BulletsList } from '../BulletsList/BulletsList';
import { PlaintextBlock } from '../PlaintextBlock/PlaintextBlock';
import { TaglineBlock } from '../TaglineBlock/TaglineBlock';

interface TextBlockProps extends Omit<CoverTextSlice, 'title'> {
  type: CoverType;
}

/** Конструкция шаблона по типу. */
function renderBlock(text: TextBlockProps) {
  switch (text.type) {
    case 'list':
      return <BulletsList list={text.list} />;
    case 'plaintext':
      return <PlaintextBlock plaintext={text.plaintext} />;
    case 'tagline':
      return <TaglineBlock tagline={text.tagline} />;
    default:
      return null;
  }
}

/**
 * Переключает текстовую конструкцию обложки. Шаблоны сменяют друг друга через
 * общий слот: уходящий блок доживает анимацию (blur+opacity), новый проявляется
 * на его месте. Начальные строки не запускают собственные анимации.
 */
export const TextBlock = memo(function TextBlock(props: TextBlockProps) {
  import.meta.env.DEV && devRender('TextBlock');
  const { entities, onLeaveEnd } = useCoverEntities([{ id: props.type, text: props }]);

  return (
    <div className="text-block">
      {entities.map(({ id, item, leaving, added }) => (
        <CoverEntity key={id} leaving={leaving} added={added} enterDirection="none" onLeaveEnd={() => onLeaveEnd(id)}>
          {renderBlock(item.text)}
        </CoverEntity>
      ))}
    </div>
  );
});
