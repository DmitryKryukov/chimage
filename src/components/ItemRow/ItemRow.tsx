import type { ReactNode } from 'react';
import { devRender } from '../../dev/renderProbe';
import { BulletStarGlyph } from '../Icon/bulletStarGlyph';
import { Icon } from '../Icon/Icon';
import './ItemRow.scss';

interface ItemRowProps {
  /** Префикс БЭМ-классов блока-владельца: `list-editor` или `tagline-editor`. */
  ns: string;
  title: string;
  /** Подпись кнопки удаления. */
  removeLabel?: string;
  /**
   * Ромбик слева от строки — только у буллитов (канон обложки). В плейнтексте
   * и таглайне маркера нет: их строки без «буллета».
   */
  showMark?: boolean;
  /**
   * Последняя строка: удалить нечего — корзина гасится блюром и опасити
   * (модификатор `item-row__remove--locked`), а из фокуса/клавиатуры уходит.
   */
  locked?: boolean;
  onRemove?: () => void;
  children: ReactNode;
}

/**
 * Общий каркас строки редактора списка: шапка с названием и удалением
 * плюс поля ввода. Классы наследуются от блока-владельца по ns-префиксу,
 * поэтому вёрстка всех редакторов не меняется.
 */
export function ItemRow({
  ns,
  title,
  removeLabel,
  showMark = false,
  locked = false,
  onRemove,
  children,
}: ItemRowProps) {
  import.meta.env.DEV && devRender('ItemRow');

  return (
    <div className={`${ns}__row`}>
      <div className={`${ns}__row-head`}>
        <span className={`${ns}__row-title`}>
          {/* Ромбик — ink-глиф: цвет наследуется от строки (currentColor). */}
          {showMark && <BulletStarGlyph className="item-row__mark" />}
          {title}
        </span>
        {onRemove && (
          <span
            className={`item-row__remove-slot${locked ? ' item-row__remove-slot--locked' : ''}`}
          >
            <button
              className={`${ns}__remove item-row__remove${locked ? ' item-row__remove--locked' : ''}`}
              type="button"
              aria-label={removeLabel}
              aria-hidden={locked || undefined}
              tabIndex={locked ? -1 : undefined}
              disabled={locked}
              onClick={onRemove}
            >
              <Icon name="trash-fill" size={15} />
            </button>
          </span>
        )}
      </div>
      {children}
    </div>
  );
}
