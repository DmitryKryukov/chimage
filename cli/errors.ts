export class InputError extends Error {}

export function message(error: unknown) {
  const detail = error instanceof Error ? error.message : String(error);
  // Ошибки парсера и браузера могут содержать фрагменты документа.
  return detail.replace(/data:image\/[^\s"']+/gi, '[изображение]').split('\n')[0].slice(0, 500);
}

export function ioError(action: string, path: string, error: unknown) {
  const code = (error as NodeJS.ErrnoException).code;
  return new Error(`${action} «${path}»${code ? ' (' + code + ')' : ''}`);
}
