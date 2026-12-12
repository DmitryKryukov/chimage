const MAX_TILT_DEG = 22;
const MAX_DEPTH_PX = 48;

/** Наклон поверхности общий для обоих режимов, глубина — только у плейсхолдера. */
export function cardHoverValues(x: number, y: number, depthEnabled: boolean, presence = 1) {
  return {
    '--tilt-x': `${-y * MAX_TILT_DEG}deg`,
    '--tilt-y': `${x * MAX_TILT_DEG}deg`,
    '--depth-x': `${depthEnabled ? -x * MAX_DEPTH_PX : 0}px`,
    '--depth-y': `${depthEnabled ? -y * MAX_DEPTH_PX : 0}px`,
    // Масштаб и смещение меняются синхронно, фон не оголяет углы рамки.
    '--placeholder-bg-zoom': String(depthEnabled ? 1 + 0.17 * presence : 1),
    '--glow-x': `${(x + 1) * 50}%`,
    '--glow-y': `${(y + 1) * 50}%`,
    '--foil-angle': `${125 + x * 20 - y * 12}deg`,
    '--foil-x': `${50 + x * 24}%`,
    '--foil-y': `${50 + y * 24}%`,
    '--foil-cross-x': `${50 - x * 18}%`,
    '--foil-cross-y': `${50 - y * 18}%`,
    '--foil-energy': `${Math.min(1, Math.hypot(x, y) / Math.SQRT2)}`,
  };
}
