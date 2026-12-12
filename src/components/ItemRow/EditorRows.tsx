import { useCallback, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useCoverEntities } from '../../hooks/useCoverEntities';
import { Icon } from '../Icon/Icon';
import './ItemRow.scss';

interface EditorRowsProps<T> {
  items: T[];
  onAdd: () => void;
  onRemove: (id: string) => void;
  buttonClass: string;
  buttonLabel: string;
  children: (item: T, index: number, remove: (id: string) => void) => ReactNode;
}

/** Изменение документа сразу получает и форма, и обложка. Снимок удалённой
 * строки нужен только для короткого схлопывания, включая отмену на полпути. */
export function EditorRows<T extends { id: string }>({
  items, onAdd, onRemove, buttonClass, buttonLabel, children,
}: EditorRowsProps<T>) {
  const { entities, onLeaveEnd } = useCoverEntities(items);
  const addRef = useRef<HTMLButtonElement>(null);
  const lastRowRef = useRef<HTMLDivElement>(null);
  const focusNewRow = useRef(false);

  useLayoutEffect(() => {
    if (!focusNewRow.current) return;
    focusNewRow.current = false;
    const row = lastRowRef.current?.firstElementChild;
    if (!row) return;
    row.querySelector<HTMLElement>('input, textarea')?.focus({ preventScroll: true });
    // Внутренний ряд уже имеет итоговую высоту, даже пока сетка раскрывается.
    reveal(row);
  }, [items]);

  const remove = useCallback((id: string) => {
    addRef.current?.focus({ preventScroll: true });
    onRemove(id);
  }, [onRemove]);

  return (
    <>
      {entities.map(({ id, item, added, leaving }, index) => (
        <div
          key={id}
          className={`item-row-slot${leaving ? ' item-row-slot--removing' : added ? ' item-row-slot--adding' : ''}`}
          ref={node => { if (node && node.inert !== leaving) node.inert = leaving; }}
          onAnimationEnd={event => {
            if (event.target !== event.currentTarget) return;
            if (leaving && event.animationName === 'item-row-remove') onLeaveEnd(id);
            // Быстрый ввод может прервать прокрутку на первой строке.
            if (event.animationName === 'item-row-add' && event.currentTarget.contains(document.activeElement)) {
              reveal(event.currentTarget);
            }
          }}
        >
          <div className="item-row-slot__clip" ref={id === items[items.length - 1]?.id ? lastRowRef : null}>
            {children(item, index, remove)}
          </div>
        </div>
      ))}
      <button
        ref={addRef}
        className={buttonClass}
        type="button"
        onClick={() => {
          focusNewRow.current = true;
          onAdd();
        }}
      >
        <Icon name="plus" size={15} />
        <span>{buttonLabel}</span>
      </button>
    </>
  );
}

function reveal(row: Element) {
  row.scrollIntoView({
    block: 'nearest',
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  });
}
