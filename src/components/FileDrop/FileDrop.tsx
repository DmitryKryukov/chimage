import { memo, useRef, useState } from 'react';
import { devRender } from '../../dev/renderProbe';
import { Icon } from '../Icon/Icon';
import './FileDrop.scss';

interface FileDropProps {
  src: string | null;
  onChange: (src: string | null) => void;
  onFile: (file: File) => Promise<void>;
}

/** По клику открываем выбор картинки. Дроп обрабатывается на всём документе. */
export const FileDrop = memo(function FileDrop({ src, onChange, onFile }: FileDropProps) {
  import.meta.env.DEV && devRender('FileDrop');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isOver, setIsOver] = useState(false);

  return (
    <div className="file-drop">
      <div
        className={`file-drop__zone${isOver ? ' file-drop__zone--over' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setIsOver(true);
        }}
        onDragLeave={() => setIsOver(false)}
        onDrop={() => setIsOver(false)}
      >
        {/* SVG-пунктир: паттерн штриха настраивается (см. FileDrop.scss). */}
        {src && (
          <button
            className="file-drop__remove"
            type="button"
            aria-label="Убрать картинку"
            onClick={(event) => {
              // Кнопка живёт внутри кликабельной зоны: не пробрасываем
              // клик удаления в зону (иначе откроется выбор файла).
              event.stopPropagation();
              onChange(null);
            }}
          >
            <Icon name="trash-fill" size={15} />
          </button>
        )}
        {src ? (
          <img className="file-drop__preview" src={src} alt="Загруженная картинка" />
        ) : (
          <span className="file-drop__hint">
            <img
              className="file-drop__hint-icon"
              src="./assets/upload-picture.webp"
              alt=""
              width={48}
              height={48}
              draggable={false}
            />
            <span>Перетащите картинку или нажмите, чтобы выбрать файл</span>
          </span>
        )}
      </div>
      <input
        ref={inputRef}
        className="file-drop__input"
        type="file"
        accept="image/*"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void onFile(file);
          event.target.value = '';
        }}
      />
    </div>
  );
});
