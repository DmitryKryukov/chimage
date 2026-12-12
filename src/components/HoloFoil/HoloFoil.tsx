import type { RefObject } from 'react';
import './HoloFoil.scss';

/** Материал картинки: рисунок неподвижен внутри её плоскости, меняется отражение. */
export function HoloFoil({ foilRef }: { foilRef: RefObject<HTMLDivElement> }) {
  return (
    <div ref={foilRef} className="holo-foil" aria-hidden="true">
      <div className="holo-foil__engraving" />
    </div>
  );
}

/** Свет на защитном покрытии: выше логотипа, без рисунка маски и параллакса. */
export function HoloGlare() {
  return (
    <div className="holo-glare" aria-hidden="true">
      <div className="holo-glare__bands" />
      <div className="holo-glare__light" />
      <div className="holo-glare__specular" />
    </div>
  );
}
