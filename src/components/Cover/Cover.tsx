import '../../styles/cover.scss';
import { forwardRef, memo, useMemo } from 'react';
import { useCoverHistoryRevision, useCoverMeta, useCoverResetRevision, useCoverText } from '../../context/CoverContext';
import { useCoverResetTransition } from '../../hooks/useCoverResetTransition';
import { CoverTitle } from '../CoverTitle/CoverTitle';
import { MemeFrame } from '../MemeFrame/MemeFrame';
import { CoverLayout } from './CoverLayout';
import { TextBlock } from '../TextBlock/TextBlock';
import { devRender } from '../../dev/renderProbe';
import './CoverMotion.scss';

/**
 * Корневой компонент обложки. Геометрия повторяет макет 1:1:
 * ширина 1600, высота = max(640, заголовок + текст + 60).
 * Подписывается на слайсы состояния и раздаёт данные детям пропсами —
 * статичные слои (шум, точечная текстура, карточка) отсекают рендеры мемо.
 */
export const Cover = memo(
  forwardRef<HTMLDivElement>(function Cover(_props, ref) {
    import.meta.env.DEV && devRender('Cover');
    const text = useCoverText();
    const meta = useCoverMeta();
    const revision = useCoverResetRevision();
    const historyRevision = useCoverHistoryRevision();
    const state = useMemo(() => ({ ...text, ...meta }), [text, meta]);
    const { displayed, phase, contentKey, onAnimationEnd } = useCoverResetTransition(state, revision, historyRevision);

    return (
      <div
        className={`cover${phase === 'idle' ? '' : ` cover--reset-${phase}`}`}
        data-reset-phase={phase === 'idle' ? undefined : phase}
        aria-busy={phase !== 'idle' || undefined}
        onAnimationEnd={onAnimationEnd}
        ref={ref}
      >
        <CoverLayout
          title={<CoverTitle key={contentKey} title={displayed.title} />}
          body={
            <TextBlock
              key={contentKey}
              type={displayed.type}
              list={displayed.list}
              plaintext={displayed.plaintext}
              tagline={displayed.tagline}
            />
          }
          card={<MemeFrame image={displayed.image} />}
        />
      </div>
    );
  }),
);
