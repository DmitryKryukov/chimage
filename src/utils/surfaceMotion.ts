export interface SurfacePosition {
  x: number;
  y: number;
  presence: number;
}

/** Одинаковая инерция на 60 и 120 Гц. Возвращаем цель по ссылке в последнем
 * кадре, чтобы остановить цикл и получить ровно нулевой наклон в покое. */
export function stepSurface(from: SurfacePosition, to: SurfacePosition, elapsedMs: number): SurfacePosition {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dp = to.presence - from.presence;
  const remaining = Math.exp(-elapsedMs / (to.presence ? 26 : 38));
  if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dp)) * remaining < 0.001) return to;
  return {
    x: to.x - dx * remaining,
    y: to.y - dy * remaining,
    presence: to.presence - dp * remaining,
  };
}
