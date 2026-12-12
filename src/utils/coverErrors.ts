/** В тосте показываем короткую подсказку. Для CLI сохраняем точный путь к полю. */
export class CoverInputError extends Error {
  constructor(readonly hint: string, detail = hint) {
    super(detail);
  }
}

export function coverErrorMessage(error: unknown, fallback = 'Не удалось открыть JSON'): string {
  return error instanceof CoverInputError ? error.hint : fallback;
}

function fieldHint(path: string): string {
  switch (path) {
    case 'type': return 'Неизвестный тип обложки';
    case 'title': return 'Введите заголовок текстом';
    case 'image': return 'Проверьте настройки картинки';
    case 'image.mode': return 'Проверьте источник картинки';
    case 'image.platform': return 'Выберите iOS, Android или Web';
    case 'image.src': return 'Проверьте данные картинки';
    case 'plaintext.subheaderEnabled': return 'Укажите, нужен ли подзаголовок';
    case 'plaintext.subheader': return 'Введите подзаголовок текстом';
    case 'plaintext':
    case 'plaintext.text': return 'Проверьте текст обложки';
    case 'plaintext.paragraphs': return 'Проверьте список абзацев';
    case 'list':
    case 'list.items': return 'Проверьте список пунктов';
    case 'tagline':
    case 'tagline.items': return 'Проверьте список таглайнов';
  }
  const item = /^(list|tagline|plaintext)\.\w+\[(\d+)\]/.exec(path);
  if (!item) return 'Проверьте данные обложки';
  const number = Number(item[2]) + 1;
  if (item[1] === 'plaintext') return `Проверьте абзац ${number}`;
  if (item[1] === 'tagline') return `Проверьте таглайн ${number}`;
  return `Проверьте пункт ${number} в списке`;
}

export function fieldError(path: string, detail: string): CoverInputError {
  return new CoverInputError(fieldHint(path), `«${path}» ${detail}`);
}
