import React from 'react';

export interface HudPixelIconProps {
  className?: string;
}

/**
 * Crisp 16x16 pixel-art Zoom / Magnifying Glass icon.
 * Replaces Lucide vector ZoomIn on the live HUD so every icon shares the same pixel resolution.
 */
export const PixelZoomIcon: React.FC<HudPixelIconProps> = React.memo(
  ({ className = 'w-4 h-4 shrink-0' }) => (
    <svg
      viewBox="0 0 16 16"
      className={`${className} pixelated pointer-events-none select-none`}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Outer lens rim */}
      <rect x="4" y="1" width="5" height="1" fill="#7dd3fc" />
      <rect x="2" y="2" width="2" height="1" fill="#7dd3fc" />
      <rect x="9" y="2" width="2" height="1" fill="#38bdf8" />
      <rect x="1" y="4" width="1" height="5" fill="#7dd3fc" />
      <rect x="11" y="4" width="1" height="5" fill="#38bdf8" />
      <rect x="2" y="9" width="2" height="1" fill="#38bdf8" />
      <rect x="9" y="9" width="2" height="1" fill="#0284c7" />
      <rect x="4" y="10" width="5" height="1" fill="#0284c7" />

      {/* Translucent glass core */}
      <rect x="4" y="2" width="5" height="8" fill="#0c4a6e" fillOpacity="0.65" />
      <rect x="2" y="3" width="9" height="6" fill="#0c4a6e" fillOpacity="0.65" />

      {/* Specular glint */}
      <rect x="4" y="3" width="2" height="1" fill="#e0f2fe" />
      <rect x="3" y="4" width="1" height="2" fill="#bae6fd" />

      {/* Plus reticle */}
      <rect x="6" y="4" width="1" height="4" fill="#bae6fd" />
      <rect x="4" y="6" width="5" height="1" fill="#bae6fd" />

      {/* Angled handle */}
      <rect x="10" y="10" width="2" height="2" fill="#38bdf8" />
      <rect x="11" y="11" width="2" height="2" fill="#7dd3fc" />
      <rect x="12" y="12" width="2" height="2" fill="#0284c7" />
      <rect x="13" y="13" width="2" height="2" fill="#0369a1" />
    </svg>
  )
);

PixelZoomIcon.displayName = 'PixelZoomIcon';

/**
 * Crisp 16x16 pixel-art Water Droplet icon.
 * Replaces raw emoji on the watering-can HUD pill.
 */
export const PixelWaterDropIcon: React.FC<HudPixelIconProps> = React.memo(
  ({ className = 'w-4 h-4 shrink-0' }) => (
    <svg
      viewBox="0 0 16 16"
      className={`${className} pixelated pointer-events-none select-none`}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Outer silhouette */}
      <rect x="7" y="1" width="2" height="2" fill="#0369a1" />
      <rect x="6" y="3" width="4" height="2" fill="#0284c7" />
      <rect x="5" y="5" width="6" height="2" fill="#0284c7" />
      <rect x="4" y="7" width="8" height="2" fill="#0284c7" />
      <rect x="3" y="9" width="10" height="3" fill="#0369a1" />
      <rect x="4" y="12" width="8" height="2" fill="#0369a1" />
      <rect x="6" y="14" width="4" height="1" fill="#0c4a6e" />

      {/* Inner bright water fill */}
      <rect x="7" y="3" width="2" height="2" fill="#38bdf8" />
      <rect x="6" y="5" width="4" height="2" fill="#38bdf8" />
      <rect x="5" y="7" width="6" height="2" fill="#38bdf8" />
      <rect x="4" y="9" width="8" height="3" fill="#38bdf8" />
      <rect x="5" y="12" width="6" height="1" fill="#0ea5e9" />

      {/* Specular highlight */}
      <rect x="5" y="8" width="2" height="2" fill="#bae6fd" />
      <rect x="5" y="9" width="1" height="2" fill="#e0f2fe" />
      <rect x="6" y="6" width="1" height="2" fill="#7dd3fc" />
    </svg>
  )
);

PixelWaterDropIcon.displayName = 'PixelWaterDropIcon';
