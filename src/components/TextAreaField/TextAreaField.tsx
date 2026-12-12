import { memo, useRef, type CSSProperties, type FocusEvent } from 'react';
import './TextAreaField.scss';
import { devRender } from '../../dev/renderProbe';
import { typograf } from '../../utils/typograf';
import { useTextareaAutosize } from '../../hooks/useTextareaAutosize';

interface TextAreaFieldProps {
  label: string;
  fieldId: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Без видимой подписи: label остаётся только для скринридеров. */
  hideLabel?: boolean;
  /** Начальное число строк поля: по умолчанию — одна. Выше — только если контент растёт. */
  rows?: number;
}

/**
 * Многострочное поле формы: без ручки ресайза — высота сама подстраивается
 * под количество строк в контенте.
 */
export const TextAreaField = memo(function TextAreaField({
  fieldId,
  label,
  value,
  onChange,
  placeholder,
  hideLabel,
  rows = 1,
}: TextAreaFieldProps) {
  import.meta.env.DEV && devRender('TextAreaField');
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useTextareaAutosize(ref, value);

  /** При потере фокуса текст типографируется: неразрывные пробелы, кавычки, тире. */
  const handleBlur = (event: FocusEvent<HTMLTextAreaElement>) => {
    const next = typograf(event.currentTarget.value);
    if (next !== value) {
      onChange(next);
    }
  };

  return (
    <label className="text-area-field">
      <span
        className={`text-area-field__label${hideLabel ? ' text-area-field__label--hidden' : ''}`}
      >
        {label}
      </span>
      <textarea
        ref={ref}
        className="text-area-field__input"
        data-field={fieldId}
        value={value}
        rows={rows}
        style={{ '--field-rows': rows } as CSSProperties}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        onBlur={handleBlur}
      />
    </label>
  );
});
