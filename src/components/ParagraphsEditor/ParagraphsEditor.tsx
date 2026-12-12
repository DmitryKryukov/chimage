import { useCoverBody } from '../../context/CoverContext';
import { devRender } from '../../dev/renderProbe';
import { ParagraphField } from './ParagraphField';
import './ParagraphsEditor.scss';

export function ParagraphsEditor() {
  import.meta.env.DEV && devRender('ParagraphsEditor');
  const { paragraphs } = useCoverBody().plaintext;
  return (
    <div className="paragraphs-editor text-area-field">
      <span className="text-area-field__label">Текст</span>
      <ParagraphField
        className="paragraphs-editor__input text-area-field__input"
        paragraphs={paragraphs}
      />
    </div>
  );
}
