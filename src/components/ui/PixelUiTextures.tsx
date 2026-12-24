import React from 'react';
import { getUiTextureSpec, type UiTextureAccent } from '../../game/uiTextureTheme.ts';

/**
 * Custom 24x24 pixel-art PixaByte Realms / Alteria orbital crystal crest.
 * Replaces generic icon badges in the Title Screen, Hub Header, and World Sanctuary Spotlight.
 */
export const AlteriaCrestEmblem: React.FC<{
  sizeClass?: string;
  accent?: UiTextureAccent;
  label?: string;
}> = React.memo(({ sizeClass = 'w-6 h-6', accent = 'cyan', label }) => {
  const isGold = accent === 'gold';
  const rim = isGold ? '#f5b942' : accent === 'emerald' ? '#34d399' : '#38bdf8';
  const hi = isGold ? '#fef08a' : accent === 'emerald' ? '#a7f3d0' : '#bae6fd';
  const mid = isGold ? '#d97706' : accent === 'emerald' ? '#059669' : '#0284c7';
  const core = isGold ? '#fffbeb' : '#e0f2fe';

  return (
    <svg
      viewBox="0 0 24 24"
      className={`${sizeClass} pixelated shrink-0`}
      shapeRendering="crispEdges"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {/* Outer beveled octagonal realm frame */}
      <rect x="6" y="1" width="12" height="2" fill={rim} />
      <rect x="4" y="3" width="2" height="2" fill={rim} />
      <rect x="18" y="3" width="2" height="2" fill={rim} />
      <rect x="2" y="5" width="2" height="14" fill={mid} />
      <rect x="20" y="5" width="2" height="14" fill={mid} />
      <rect x="4" y="19" width="2" height="2" fill={mid} />
      <rect x="18" y="19" width="2" height="2" fill={mid} />
      <rect x="6" y="21" width="12" height="2" fill={mid} />

      {/* Dark cosmic plate interior */}
      <rect x="6" y="3" width="12" height="18" fill="#061229" />
      <rect x="4" y="5" width="16" height="14" fill="#061229" />

      {/* Inner beveled highlight rim */}
      <rect x="7" y="3" width="10" height="1" fill={hi} fillOpacity="0.65" />
      <rect x="5" y="6" width="1" height="11" fill={rim} fillOpacity="0.35" />

      {/* Faceted Aether Core Diamond */}
      <rect x="11" y="5" width="2" height="14" fill={rim} />
      <rect x="9" y="7" width="6" height="10" fill={mid} />
      <rect x="7" y="10" width="10" height="4" fill={rim} />
      <rect x="10" y="8" width="4" height="8" fill={hi} />
      <rect x="11" y="9" width="2" height="5" fill={core} />

      {/* Orbiting corner rune sparks */}
      <rect x="6" y="6" width="2" height="2" fill="#fde047" />
      <rect x="16" y="16" width="2" height="2" fill={hi} />
    </svg>
  );
});

AlteriaCrestEmblem.displayName = 'AlteriaCrestEmblem';

/**
 * Crisp non-blocking pixel-art corner brackets and rivets for spotlight cards and hulls.
 */
export const PixelCornerRivets: React.FC<{
  accent?: UiTextureAccent;
}> = React.memo(({ accent = 'cyan' }) => {
  const { borderHex, highlightHex } = getUiTextureSpec(accent);
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {/* Top-Left Corner Bracket */}
      <svg
        viewBox="0 0 12 12"
        className="w-3 h-3 absolute top-1 left-1 pixelated"
        shapeRendering="crispEdges"
      >
        <rect x="0" y="0" width="8" height="2" fill={borderHex} />
        <rect x="0" y="0" width="2" height="8" fill={borderHex} />
        <rect x="2" y="2" width="2" height="2" fill={highlightHex} />
      </svg>
      {/* Top-Right Corner Bracket */}
      <svg
        viewBox="0 0 12 12"
        className="w-3 h-3 absolute top-1 right-1 pixelated"
        shapeRendering="crispEdges"
      >
        <rect x="4" y="0" width="8" height="2" fill={borderHex} />
        <rect x="10" y="0" width="2" height="8" fill={borderHex} />
        <rect x="8" y="2" width="2" height="2" fill={highlightHex} />
      </svg>
      {/* Bottom-Left Corner Bracket */}
      <svg
        viewBox="0 0 12 12"
        className="w-3 h-3 absolute bottom-1 left-1 pixelated"
        shapeRendering="crispEdges"
      >
        <rect x="0" y="10" width="8" height="2" fill={borderHex} fillOpacity="0.65" />
        <rect x="0" y="4" width="2" height="8" fill={borderHex} fillOpacity="0.65" />
      </svg>
      {/* Bottom-Right Corner Bracket */}
      <svg
        viewBox="0 0 12 12"
        className="w-3 h-3 absolute bottom-1 right-1 pixelated"
        shapeRendering="crispEdges"
      >
        <rect x="4" y="10" width="8" height="2" fill={borderHex} fillOpacity="0.65" />
        <rect x="10" y="4" width="2" height="8" fill={borderHex} fillOpacity="0.65" />
      </svg>
    </div>
  );
});

PixelCornerRivets.displayName = 'PixelCornerRivets';

/**
 * Stepped pixel-art section divider with centered glowing diamond motif.
 */
export const PixelFrameDivider: React.FC<{
  accent?: UiTextureAccent;
  className?: string;
}> = React.memo(({ accent = 'cyan', className = '' }) => {
  const { borderHex, highlightHex } = getUiTextureSpec(accent);
  return (
    <div aria-hidden="true" className={`flex items-center gap-2 ${className}`.trim()}>
      <div
        className="flex-1 h-[2px]"
        style={{
          background: `linear-gradient(90deg, transparent 0%, ${borderHex}66 100%)`,
        }}
      />
      <svg viewBox="0 0 10 10" className="w-2.5 h-2.5 pixelated shrink-0" shapeRendering="crispEdges">
        <rect x="4" y="1" width="2" height="8" fill={borderHex} />
        <rect x="1" y="4" width="8" height="2" fill={borderHex} />
        <rect x="3" y="3" width="4" height="4" fill={highlightHex} />
        <rect x="4" y="4" width="2" height="2" fill="#ffffff" />
      </svg>
      <div
        className="flex-1 h-[2px]"
        style={{
          background: `linear-gradient(90deg, ${borderHex}66 0%, transparent 100%)`,
        }}
      />
    </div>
  );
});

PixelFrameDivider.displayName = 'PixelFrameDivider';
