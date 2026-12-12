import { memo } from 'react';
import { useCoverActions, useCoverBody } from '../../context/CoverContext';
import type { TaglineItem } from '../../types/cover';
import { devRender } from '../../dev/renderProbe';
import { EditorRows } from '../ItemRow/EditorRows';
import { ItemRow } from '../ItemRow/ItemRow';
import { TextAreaField } from '../TextAreaField/TextAreaField';
import { TextField } from '../TextField/TextField';
import './TaglineEditor.scss';

interface TaglineEditRowProps {
  item: TaglineItem;
  title: string;
  /** Единственный таглайн — корзина гасится (см. ItemRow). */
  locked: boolean;
  onRemove: (id: string) => void;
}

/** Мемо-строка: при вводе в соседнем таглайне не перерисовывается. */
const TaglineEditRow = memo(function TaglineEditRow({
  item,
  title,
  locked,
  onRemove,
}: TaglineEditRowProps) {
  import.meta.env.DEV && devRender('TaglineRow');
  const { updateTaglineItem } = useCoverActions();

  return (
    <ItemRow
      ns="tagline-editor"
      title={title}
      locked={locked}
      removeLabel={`Удалить ${title.toLowerCase()}`}
      onRemove={() => onRemove(item.id)}
    >
      {/* Поля строки идут крышкой к крыше: подсказки несут плейсхолдеры. */}
      <div className="tagline-editor__fields">
        <TextField
          label="Заголовок"
          hideLabel
          fieldId={`tagline:${item.id}:title`}
          value={item.title}
          placeholder="Заголовок"
          onChange={(title) => updateTaglineItem(item.id, { title })}
        />
        <TextAreaField
          label="Текст"
          hideLabel
          fieldId={`tagline:${item.id}:text`}
          value={item.text}
          placeholder="Текст"
          onChange={(text) => updateTaglineItem(item.id, { text })}
        />
      </div>
    </ItemRow>
  );
});

/** Строки конструкции «таглайн»: заголовок + текст, добавление и удаление. */
export function TaglineEditor() {
  import.meta.env.DEV && devRender('TaglineEditor');
  const { items } = useCoverBody().tagline;
  const { addTaglineItem, removeTaglineItem } = useCoverActions();

  return (
    <div className="tagline-editor">
      {items.length === 0 && (
        <p className="tagline-editor__empty">Таглайнов пока нет — добавьте первый.</p>
      )}
      <EditorRows
        items={items}
        onAdd={addTaglineItem}
        onRemove={removeTaglineItem}
        buttonClass="tagline-editor__add"
        buttonLabel="Добавить таглайн"
      >
        {(item, index, handleRemove) => (
          <TaglineEditRow
            item={item}
            title={`Таглайн ${index + 1}`}
            locked={items.length === 1}
            onRemove={handleRemove}
          />
        )}
      </EditorRows>
    </div>
  );
}
