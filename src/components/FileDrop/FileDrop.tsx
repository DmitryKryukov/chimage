import { memo, useRef, useState, type DragEvent } from 'react';
import { devRender } from '../../dev/renderProbe';
import { isImageFile } from '../../utils/image';
import { Icon } from '../Icon/Icon';
import './FileDrop.scss';

interface FileDropProps {
  src: string | null;
  onChange: (src: string | null) => void;
  onFile: (file: File) => Promise<void>;
}

/** Зона загрузки своей картинки: клик или drag&drop с превью и состоянием ошибки. */
export const FileDrop = memo(function FileDrop({ src, onChange, onFile }: FileDropProps) {
  import.meta.env.DEV && devRender('FileDrop');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isOver, setIsOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return;
    setError(null);
    try {
      await onFile(file);
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : 'Не удалось прочитать картинку');
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsOver(false);
    const files = Array.from(event.dataTransfer.files);
    void handleFile(files.find(isImageFile) ?? files[0]);
  };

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
        onDrop={handleDrop}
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
      {error && (
        <p className="file-drop__error" role="alert">
          <Icon name="alert" size={14} />
          <span>{error}</span>
        </p>
      )}
      <input
        ref={inputRef}
        className="file-drop__input"
        type="file"
        accept="image/*"
        onChange={(event) => {
          void handleFile(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
    </div>
  );
});
