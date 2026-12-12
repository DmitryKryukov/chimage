import { type AnimationEvent, type ReactNode } from 'react';
import type { CoverEntityDirection } from '../../utils/coverEntities';
import './CoverEntity.scss';

/** Направление сдвига ухода сущности (по позиции в списке). */
export type CoverEntityLeave = CoverEntityDirection;

interface CoverEntityProps {
  /** Контейнер-владелец: `li` для списков обложки, `div` для блоков плейнтекста. */
  as?: 'div' | 'li';
  className?: string;
  /** Сущность удалилась и доживает анимацию исчезновения. */
  leaving?: boolean;
  /**
   * Куда уезжает уходящая сущность: верхняя — вверх, последняя — вниз,
   * между другими — растворяется на месте (без сдвига).
   */
  leaveDirection?: CoverEntityLeave;
  /** Новая строка или смена шаблона. У начальных строк эффект не нужен. */
  added?: boolean;
  enterDirection?: CoverEntityDirection;
  /** Анимация исчезновения закончилась — можно размонтировать. */
  onLeaveEnd?: () => void;
  children: ReactNode;
}

/**
 * Слот сущности обложки — общий каркас анимаций добавления/удаления.
 * Снаружи грид-слот анимирует высоту (место), внутри контент проявляется
 * из blur+opacity (+сдвиг у добавленных строк) — тот же язык движения, что у
 * строк сайдбара (см. item-row-slot и sidebar__reveal).
 */
export function CoverEntity({
  as: Tag = 'div',
  className = '',
  leaving = false,
  leaveDirection = 'none',
  added = false,
  enterDirection = 'down',
  onLeaveEnd,
  children,
}: CoverEntityProps) {
  const handleAnimationEnd = (event: AnimationEvent<HTMLElement>) => {
    // Грид-слот анимирует высоту и хранит её до onLeaveEnd; у контента
    // и вложенных элементов свои анимации — ждём только собственную.
    if (event.target !== event.currentTarget || event.animationName !== 'cover-entity-leave-space') return;
    onLeaveEnd?.();
  };

  const classes = [
    'cover-entity',
    added && 'cover-entity--enter',
    added && enterDirection === 'up' && 'cover-entity--enter-up',
    added && enterDirection === 'none' && 'cover-entity--enter-still',
    leaving && 'cover-entity--leaving',
    leaving && leaveDirection === 'up' && 'cover-entity--leave-up',
    leaving && leaveDirection === 'down' && 'cover-entity--leave-down',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Tag className={classes} onAnimationEnd={handleAnimationEnd} aria-hidden={leaving || undefined}>
      <div className="cover-entity__clip">{children}</div>
    </Tag>
  );
}
