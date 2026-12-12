const INTRO_KEY = 'chimage-editor-intro-seen';

/** Отдельно от черновика, чтобы сброс обложки не повторял первый вход. */
export function takeFirstVisit(host: Pick<Window, 'localStorage' | 'sessionStorage'> = window): boolean {
  for (const store of ['localStorage', 'sessionStorage'] as const) {
    try {
      const storage = host[store];
      if (storage.getItem(INTRO_KEY)) return false;
      storage.setItem(INTRO_KEY, '1');
      return true;
    } catch {
      // При запрете постоянного хранения пробуем запомнить вход во вкладке.
    }
  }
  return false;
}
