import { memo } from 'react';
import { devRender } from '../../dev/renderProbe';

/** Точечная текстура в верхней части обложки (1600×401, с затуханием по маске). Статичный слой. */
export const PatternLayer = memo(function PatternLayer() {
  import.meta.env?.DEV && devRender('PatternLayer');
  return (
    <div className="cover__pattern" aria-hidden="true">
      <div className="cover__pattern-raster" />
    </div>
  );
});
