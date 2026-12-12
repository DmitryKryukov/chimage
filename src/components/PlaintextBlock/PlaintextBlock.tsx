import { memo } from 'react';
import { useCoverActions } from '../../context/CoverContext';
import type { PlaintextState } from '../../types/cover';
import { useCoverEntities } from '../../hooks/useCoverEntities';
import { devRender } from '../../dev/renderProbe';
import { CoverEntity } from '../CoverEntity/CoverEntity';
import { InlineText } from '../InlineText/InlineText';
import { ParagraphField } from '../ParagraphsEditor/ParagraphField';

export const PlaintextBlock = memo(function PlaintextBlock({
  plaintext,
}: {
  plaintext: PlaintextState;
}) {
  import.meta.env.DEV && devRender('PlaintextBlock');
  const { subheaderEnabled, subheader, paragraphs } = plaintext;
  const { setSubheader } = useCoverActions();
  const { entities, onLeaveEnd } = useCoverEntities(
    subheaderEnabled ? [{ id: 'subheader', text: subheader }] : [],
  );

  return (
    <div className="plaintext-block">
      {entities.map(({ id, item, added, leaving }) => (
        <CoverEntity
          key={id}
          className={`plaintext-block__subheader-entity${item.text.trim() ? '' : ' plaintext-block__subheader-entity--empty'}`}
          leaving={leaving}
          leaveDirection="up"
          added={added}
          enterDirection="up"
          onLeaveEnd={() => onLeaveEnd(id)}
        >
          <InlineText
            className="plaintext-block__subheader"
            fieldId="subheader"
            value={item.text}
            onChange={setSubheader}
            placeholder="Подзаголовок"
            ariaLabel="Подзаголовок"
          />
        </CoverEntity>
      ))}
      <ParagraphField className="inline-text plaintext-block__text" paragraphs={paragraphs} />
    </div>
  );
});
