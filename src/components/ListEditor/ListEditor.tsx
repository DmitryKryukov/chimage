import { memo } from 'react';
import { useCoverActions, useCoverBody } from '../../context/CoverContext';
import type { Bullet } from '../../types/cover';
import { devRender } from '../../dev/renderProbe';
import { EditorRows } from '../ItemRow/EditorRows';
import { ItemRow } from '../ItemRow/ItemRow';
import { TextAreaField } from '../TextAreaField/TextAreaField';
import { TextField } from '../TextField/TextField';
import './ListEditor.scss';

interface BulletEditRowProps {
  bullet: Bullet;
  title: string;
  /** Последняя строка — корзина гасится (см. ItemRow). */
  locked: boolean;
  onRemove: (id: string) => void;
}

/** Мемо-строка: при вводе в соседнем пункте не перерисовывается. */
const BulletEditRow = memo(function BulletEditRow({
  bullet,
  title,
  locked,
  onRemove,
}: BulletEditRowProps) {
  import.meta.env.DEV && devRender('BulletRow');
  const { updateListItem } = useCoverActions();

  return (
    <ItemRow
      ns="list-editor"
      title={title}
      showMark
      locked={locked}
      removeLabel={`Удалить ${title.toLowerCase()}`}
      onRemove={() => onRemove(bullet.id)}
    >
      {/* Поля строки идут крышкой к крыше: подсказки несут плейсхолдеры. */}
      <div className="list-editor__fields">
        <TextField
          label="Префикс (жирный)"
          hideLabel
          fieldId={`bullet:${bullet.id}:prefix`}
          value={bullet.prefix}
          placeholder="Префикс: "
          onChange={(prefix) => updateListItem(bullet.id, { prefix })}
        />
        <TextAreaField
          label="Текст"
          hideLabel
          fieldId={`bullet:${bullet.id}:text`}
          value={bullet.text}
          placeholder="Текст"
          onChange={(text) => updateListItem(bullet.id, { text })}
        />
      </div>
    </ItemRow>
  );
});

/** Строки конструкции «буллиты»: префикс + текст, добавление и удаление. */
export function ListEditor() {
  import.meta.env.DEV && devRender('ListEditor');
  const { items } = useCoverBody().list;
  const { addListItem, removeListItem } = useCoverActions();

  return (
    <div className="list-editor">
      {items.length === 0 && (
        <p className="list-editor__empty">Пунктов пока нет — добавьте первый.</p>
      )}
      <EditorRows
        items={items}
        onAdd={addListItem}
        onRemove={removeListItem}
        buttonClass="list-editor__add"
        buttonLabel="Добавить пункт"
      >
        {(bullet, index, handleRemove) => (
          <BulletEditRow
            bullet={bullet}
            title={`Пункт ${index + 1}`}
            locked={items.length === 1}
            onRemove={handleRemove}
          />
        )}
      </EditorRows>
    </div>
  );
}
