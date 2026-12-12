export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** Формат даты для имени файла: YYYY-MM-DD. */
export function todayISODate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}
