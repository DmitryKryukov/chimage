// Строка src в каноническом JSON: ключ всегда стоит отдельной строкой.
const SRC_KEY_RE = /^\s*"src"\s*:\s*/m;

/** Большой base64 превышает лимит повторений regexp в WebKit.
 * Ищем только ключ регуляркой, границу литерала — без backtracking. */
function srcLiteralRange(json: string): { start: number; end: number } | undefined {
  const key = SRC_KEY_RE.exec(json);
  if (!key) return;
  const start = key.index + key[0].length;
  if (json.startsWith('null', start)) return { start, end: start + 4 };
  if (json[start] !== '"') return;
  let cursor = start + 1;
  while (cursor < json.length) {
    const quote = json.indexOf('"', cursor);
    if (quote === -1) return;
    let backslashes = 0;
    for (let index = quote - 1; json[index] === '\\'; index--) backslashes++;
    if (backslashes % 2 === 0) return { start, end: quote + 1 };
    cursor = quote + 1;
  }
}

export type SrcValue = string | null | undefined;

export function isDataImage(src: SrcValue): src is string {
  return typeof src === 'string' && src.startsWith('data:image/');
}

/** Свёрнутая подпись сохраняет MIME: data:image/png;base64,… */
export function foldedLabel(src: string): string {
  const comma = src.indexOf(',');
  return comma === -1 ? 'data:image/…' : `${src.slice(0, comma + 1)}…`;
}

/** Значение src из текста, даже если остальной JSON временно невалиден. */
export function readSrc(json: string): SrcValue {
  const range = srcLiteralRange(json);
  if (!range) return undefined;
  try {
    return JSON.parse(json.slice(range.start, range.end)) as string | null;
  } catch {
    return undefined;
  }
}

export function foldSrc(json: string, literal: string): string {
  const range = srcLiteralRange(json);
  if (!range || json[range.start] !== '"') return json;
  return json.slice(0, range.start) + literal + json.slice(range.end);
}
