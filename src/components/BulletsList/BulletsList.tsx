import { memo } from 'react';
import { useCoverActions } from '../../context/CoverContext';
import type { Bullet, ListState } from '../../types/cover';
import { useCoverEntities } from '../../hooks/useCoverEntities';
import { devRender } from '../../dev/renderProbe';
import { CoverEntity, type CoverEntityLeave } from '../CoverEntity/CoverEntity';
import { RowContent, rowLayout } from '../Cover/CoverLayout';
import { InlineText } from '../InlineText/InlineText';
import { OptionalPrefix } from '../OptionalPrefix/OptionalPrefix';

const CoverBulletRow = memo(function CoverBulletRow({
  bullet,
  leaving,
  leaveDirection,
  added,
  enterDirection,
  onLeaveEnd,
}: {
  bullet: Bullet;
  leaving: boolean;
  leaveDirection: CoverEntityLeave;
  added: boolean;
  enterDirection: CoverEntityLeave;
  onLeaveEnd: (id: string) => void;
}) {
  const { updateListItem } = useCoverActions();

  const update = (patch: Partial<Omit<Bullet, 'id'>>) => {
    updateListItem(bullet.id, patch);
  };

  const layout = rowLayout('list', bullet.prefix, bullet.text);

  return (
    <CoverEntity
      as="li"
      leaving={leaving}
      leaveDirection={leaveDirection}
      added={added}
      enterDirection={enterDirection}
      onLeaveEnd={() => onLeaveEnd(bullet.id)}
      className={layout.className}
    >
      <RowContent type="list">
        <OptionalPrefix
          hidden={layout.hidePrefix}
          fieldId={`bullet:${bullet.id}:prefix`}
          value={bullet.prefix}
          onChange={(prefix) => update({ prefix })}
          className={layout.prefixClass}
          placeholder="Префикс:"
          ariaLabel="Жирный префикс строки"
        />
        <InlineText
          className={layout.textClass}
          fieldId={`bullet:${bullet.id}:text`}
          value={bullet.text}
          onChange={(text) => update({ text })}
          placeholder="Текст пункта"
          ariaLabel="Текст пункта"
        />
      </RowContent>
    </CoverEntity>
  );
});

/** Конструкция «с буллитами»: звезда + жирный префикс + текст. */
export const BulletsList = memo(function BulletsList({ list }: { list: ListState }) {
  import.meta.env.DEV && devRender('BulletsList');
  const { entities, onLeaveEnd } = useCoverEntities(list.items);

  return (
    <ul className="bullets-list">
      {entities.map(({ id, item, leaving, leaveDirection, added, enterDirection }) => (
        <CoverBulletRow
          key={id}
          bullet={item}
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
