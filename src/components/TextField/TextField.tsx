import { memo, type FocusEvent, type Ref } from 'react';
import './TextField.scss';
import { devRender } from '../../dev/renderProbe';
import { typograf } from '../../utils/typograf';

interface TextFieldProps {
  label: string;
  fieldId: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Без видимой подписи: label остаётся только для скринридеров. */
  hideLabel?: boolean;
  /** Внешний фокус: например, поле надзаголовка фокусируется при включении тоггла. */
  inputRef?: Ref<HTMLInputElement>;
}

export const TextField = memo(function TextField({ fieldId, label, value, onChange, placeholder, hideLabel, inputRef }: TextFieldProps) {
  import.meta.env.DEV && devRender('TextField');

  /** При потере фокуса текст типографируется: неразрывные пробелы, кавычки, тире. */
  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    const next = typograf(event.currentTarget.value);
    if (next !== value) {
      onChange(next);
    }
  };

  return (
    <label className="text-field">
      <span
        className={`text-field__label${hideLabel ? ' text-field__label--hidden' : ''}`}
      >
        {label}
      </span>
      <input
        ref={inputRef}
        className="text-field__input"
        type="text"
        data-field={fieldId}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        onBlur={handleBlur}
      />
    </label>
  );
});
