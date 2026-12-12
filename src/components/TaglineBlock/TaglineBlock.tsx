import { memo } from 'react';
import { useCoverActions } from '../../context/CoverContext';
import type { TaglineItem, TaglineState } from '../../types/cover';
import { useCoverEntities } from '../../hooks/useCoverEntities';
import { devRender } from '../../dev/renderProbe';
import { CoverEntity, type CoverEntityLeave } from '../CoverEntity/CoverEntity';
import { RowContent, rowLayout } from '../Cover/CoverLayout';
import { InlineText } from '../InlineText/InlineText';
import { OptionalPrefix } from '../OptionalPrefix/OptionalPrefix';

const CoverTaglineRow = memo(function CoverTaglineRow({
  item,
  leaving,
  leaveDirection,
  added,
  enterDirection,
  onLeaveEnd,
}: {
  item: TaglineItem;
  leaving: boolean;
  leaveDirection: CoverEntityLeave;
  added: boolean;
  enterDirection: CoverEntityLeave;
  onLeaveEnd: (id: string) => void;
}) {
  const { updateTaglineItem } = useCoverActions();

  const update = (patch: Partial<Omit<TaglineItem, 'id'>>) => {
    updateTaglineItem(item.id, patch);
  };

  const layout = rowLayout('tagline', item.title, item.text);

  return (
    <CoverEntity
      as="li"
      leaving={leaving}
      leaveDirection={leaveDirection}
      added={added}
      enterDirection={enterDirection}
      onLeaveEnd={() => onLeaveEnd(item.id)}
      className={layout.className}
    >
      <RowContent type="tagline">
        <OptionalPrefix
          hidden={layout.hidePrefix}
          fieldId={`tagline:${item.id}:title`}
          value={item.title}
          onChange={(title) => update({ title })}
          className={layout.prefixClass}
          placeholder="Заголовок"
          ariaLabel="Заголовок строки"
        />
        <InlineText
          className={layout.textClass}
          fieldId={`tagline:${item.id}:text`}
          value={item.text}
          onChange={(text) => update({ text })}
          placeholder="Текст"
          ariaLabel="Текст строки"
        />
      </RowContent>
    </CoverEntity>
  );
});

/** Конструкция «таглайн»: строки «заголовок + текст», 64/66. */
export const TaglineBlock = memo(function TaglineBlock({ tagline }: { tagline: TaglineState }) {
  import.meta.env.DEV && devRender('TaglineBlock');
  const { entities, onLeaveEnd } = useCoverEntities(tagline.items);

  return (
    <ul className="tagline-block">
      {entities.map(({ id, item, leaving, leaveDirection, added, enterDirection }) => (
        <CoverTaglineRow
          key={id}
          item={item}
          leaving={leaving}
          leaveDirection={leaveDirection}
          added={added}
          enterDirection={enterDirection}
          onLeaveEnd={onLeaveEnd}
        />
      ))}
    </ul>
  );
});
