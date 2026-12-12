import { memo } from 'react';
import { devRender } from '../../dev/renderProbe';

/** Плёночное зерно поверх всей обложки (тайл 470×470, overlay 38%). Статичный слой. */
export const NoiseLayer = memo(function NoiseLayer() {
  import.meta.env?.DEV && devRender('NoiseLayer');
  return (
    <div className="cover__noise" aria-hidden="true">
      <div className="cover__noise-tile" />
    </div>
  );
});
