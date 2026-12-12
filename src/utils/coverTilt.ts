const MAX_TILT_DEG = 1.6;

/** Одна запись на внешней плоскости, без передачи углов её потомкам. */
export function coverTiltValues(x: number, y: number) {
  return {
    transform: `rotateX(${-y * MAX_TILT_DEG}deg) rotateY(${x * MAX_TILT_DEG}deg)`,
  };
}
