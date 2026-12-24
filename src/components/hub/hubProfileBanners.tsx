import React from 'react';

export type HubVisualBannerKind =
  | 'marketplace'
  | 'profile'
  | 'masteries'
  | 'achievements'
  | 'settings';

export interface HubVisualBannerButtonProps {
  kind: HubVisualBannerKind;
  active?: boolean;
  badgeCount?: number;
  compact?: boolean;
  testId?: string;
  ariaLabel: string;
  onClick: () => void;
}

/**
 * High-craft pixel-art visual-only icon banner artwork buttons matching PixaByte Realms / Alteria
 * quality (crispEdges, cosmic bevel framing, corner rivets, interpretable emblem silhouette, zero
 * noisy text labels inside the button).
 */
export const HubVisualBannerButton: React.FC<HubVisualBannerButtonProps> = React.memo(
  ({
    kind,
    active = false,
    badgeCount,
    compact = false,
    testId,
    ariaLabel,
    onClick,
  }) => {
    const palette =
      kind === 'marketplace'
        ? {
            rim: active ? '#6ee7b7' : '#34d399',
            mid: '#059669',
            bgTop: '#08291e',
            bgBot: '#04140f',
            glow: 'shadow-[0_0_16px_rgba(52,211,153,0.3)]',
          }
        : kind === 'achievements'
          ? {
              rim: active ? '#fef08a' : '#f5b942',
              mid: '#d97706',
              bgTop: '#2c1b07',
              bgBot: '#140c03',
              glow: 'shadow-[0_0_16px_rgba(245,185,66,0.35)]',
            }
          : kind === 'masteries'
            ? {
                rim: active ? '#99f6e4' : '#2dd4bf',
                mid: '#0d9488',
                bgTop: '#072729',
                bgBot: '#041316',
                glow: 'shadow-[0_0_16px_rgba(45,212,191,0.32)]',
              }
            : kind === 'profile'
              ? {
                  rim: active ? '#bae6fd' : '#38bdf8',
                  mid: '#0284c7',
                  bgTop: '#0a2544',
                  bgBot: '#051224',
                  glow: 'shadow-[0_0_16px_rgba(56,189,248,0.32)]',
                }
              : {
                  rim: active ? '#e2e8f0' : '#7dd3fc',
                  mid: '#3b82f6',
                  bgTop: '#0c1f3a',
                  bgBot: '#050e1c',
                  glow: 'shadow-[0_0_16px_rgba(125,211,252,0.28)]',
                };

    return (
      <button
        type="button"
        data-testid={testId}
        aria-label={ariaLabel}
        aria-pressed={active}
        title={ariaLabel}
        onClick={onClick}
        className={`group hub-press-btn relative w-full ${
          compact ? 'h-[52px] sm:h-[58px]' : 'h-[64px] sm:h-[74px]'
        } rounded-[11px] overflow-hidden flex items-center justify-center cursor-pointer select-none transition-all duration-150 ${
          active
            ? `ring-2 ring-white/80 scale-[1.01] ${palette.glow}`
            : 'hover:brightness-110 active:scale-[0.98]'
        }`}
      >
        <svg
          viewBox="0 0 96 32"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full pixelated pointer-events-none"
          shapeRendering="crispEdges"
          aria-hidden="true"
        >
          {/* Outer Dark Silhouette & Beveled Plate */}
          <rect x="0" y="0" width="96" height="32" fill="#030712" />
          <rect x="1" y="1" width="94" height="30" fill={palette.mid} />
          <rect x="2" y="2" width="92" height="14" fill={palette.bgTop} />
          <rect x="2" y="16" width="92" height="14" fill={palette.bgBot} />

          {/* Top Specular Bevel & Inner Rim */}
          <rect x="3" y="2" width="90" height="1" fill={palette.rim} opacity={active ? 0.95 : 0.65} />
          <rect x="3" y="29" width="90" height="1" fill="#020617" />

          {/* Subtle Decorative Horizon Grid Wings */}
          <rect x="8" y="15" width="22" height="1" fill={palette.rim} opacity="0.28" />
          <rect x="14" y="17" width="16" height="1" fill={palette.mid} opacity="0.35" />
          <rect x="66" y="15" width="22" height="1" fill={palette.rim} opacity="0.28" />
          <rect x="66" y="17" width="16" height="1" fill={palette.mid} opacity="0.35" />

          {/* Corner Pixel Rivets */}
          <rect x="4" y="4" width="2" height="2" fill={palette.rim} opacity="0.8" />
          <rect x="90" y="4" width="2" height="2" fill={palette.rim} opacity="0.8" />
          <rect x="4" y="26" width="2" height="2" fill={palette.mid} opacity="0.7" />
          <rect x="90" y="26" width="2" height="2" fill={palette.mid} opacity="0.7" />

          {/* Ambient Star Motes */}
          <rect x="20" y="8" width="1" height="1" fill={palette.rim} opacity="0.7" />
          <rect x="75" y="9" width="1" height="1" fill="#fef08a" opacity="0.75" />
          <rect x="25" y="23" width="1" height="1" fill={palette.rim} opacity="0.5" />
          <rect x="71" y="22" width="1" height="1" fill={palette.rim} opacity="0.5" />

          {/* Center Emblem Medallion Pedestal */}
          <rect x="35" y="4" width="26" height="24" fill="#030814" />
          <rect x="36" y="5" width="24" height="22" fill={palette.bgTop} />
          <rect x="37" y="5" width="22" height="1" fill={palette.rim} opacity="0.85" />
          <rect x="36" y="26" width="24" height="1" fill={palette.mid} opacity="0.8" />

          {/* Interpretable Pixel Artwork by Page Kind */}
          {kind === 'marketplace' && (
            <g>
              {/* Market Awning Stripes (Emerald / Gold / Cream) */}
              <rect x="39" y="8" width="18" height="2" fill="#047857" />
              <rect x="38" y="10" width="4" height="4" fill="#34d399" />
              <rect x="42" y="10" width="4" height="4" fill="#fef08a" />
              <rect x="46" y="10" width="4" height="4" fill="#34d399" />
              <rect x="50" y="10" width="4" height="4" fill="#fef08a" />
              <rect x="54" y="10" width="4" height="4" fill="#34d399" />
              {/* Stall Pillars & Wooden Counter */}
              <rect x="40" y="14" width="2" height="7" fill="#92400e" />
              <rect x="54" y="14" width="2" height="7" fill="#92400e" />
              <rect x="39" y="20" width="18" height="4" fill="#b45309" />
              <rect x="39" y="20" width="18" height="1" fill="#fbbf24" />
              {/* Gleaming Gem & Coin Display */}
              <rect x="45" y="16" width="3" height="3" fill="#f43f5e" />
              <rect x="46" y="16" width="1" height="1" fill="#ffe4e6" />
              <rect x="50" y="17" width="2" height="2" fill="#38bdf8" />
            </g>
          )}

          {kind === 'profile' && (
            <g>
              {/* Explorer Bust & Visor Crest */}
              <rect x="44" y="8" width="8" height="7" fill="#38bdf8" />
              <rect x="45" y="9" width="6" height="5" fill="#bae6fd" />
              <rect x="46" y="10" width="4" height="2" fill="#082f49" />
              <rect x="46" y="10" width="2" height="1" fill="#ffffff" />
              {/* Armored Shoulders & Core Star */}
              <rect x="40" y="16" width="16" height="8" fill="#0284c7" />
              <rect x="42" y="16" width="12" height="2" fill="#7dd3fc" />
              <rect x="47" y="19" width="2" height="3" fill="#fde047" />
              <rect x="46" y="20" width="4" height="1" fill="#fef08a" />
            </g>
          )}

          {kind === 'masteries' && (
            <g>
              {/* Left: Golden Grain & Emerald Sprout */}
              <rect x="42" y="12" width="2" height="11" fill="#10b981" />
              <rect x="39" y="16" width="3" height="2" fill="#34d399" />
              <rect x="44" y="15" width="3" height="2" fill="#6ee7b7" />
              <rect x="41" y="9" width="4" height="3" fill="#facc15" />
              <rect x="42" y="9" width="2" height="1" fill="#fef08a" />
              {/* Right: Faceted Cyan Farmablock Rune Cube */}
              <rect x="49" y="12" width="8" height="8" fill="#0284c7" />
              <rect x="50" y="13" width="6" height="6" fill="#38bdf8" />
              <rect x="51" y="14" width="4" height="4" fill="#bae6fd" />
              <rect x="51" y="14" width="2" height="2" fill="#ffffff" />
              <rect x="52" y="9" width="2" height="2" fill="#fde047" />
            </g>
          )}

          {kind === 'achievements' && (
            <g>
              {/* Golden Pixel Trophy Chalice */}
              <rect x="42" y="8" width="12" height="2" fill="#fef08a" />
              <rect x="40" y="10" width="2" height="5" fill="#f59e0b" />
              <rect x="54" y="10" width="2" height="5" fill="#f59e0b" />
              <rect x="42" y="10" width="12" height="6" fill="#facc15" />
              <rect x="44" y="16" width="8" height="2" fill="#eab308" />
              <rect x="47" y="18" width="2" height="3" fill="#d97706" />
              <rect x="43" y="21" width="10" height="3" fill="#b45309" />
              <rect x="44" y="21" width="8" height="1" fill="#fde047" />
              {/* Crown Star Gleam */}
              <rect x="47" y="11" width="2" height="4" fill="#ffffff" />
              <rect x="46" y="12" width="4" height="2" fill="#ffffff" />
            </g>
          )}

          {kind === 'settings' && (
            <g>
              {/* Precision Aether Gear */}
              <rect x="46" y="7" width="4" height="2" fill="#bae6fd" />
              <rect x="46" y="23" width="4" height="2" fill="#0284c7" />
              <rect x="39" y="14" width="2" height="4" fill="#7dd3fc" />
              <rect x="55" y="14" width="2" height="4" fill="#7dd3fc" />
              <rect x="41" y="9" width="2" height="2" fill="#bae6fd" />
              <rect x="53" y="9" width="2" height="2" fill="#bae6fd" />
              <rect x="41" y="21" width="2" height="2" fill="#0284c7" />
              <rect x="53" y="21" width="2" height="2" fill="#0284c7" />
              <rect x="42" y="10" width="12" height="12" fill="#38bdf8" />
              <rect x="44" y="12" width="8" height="8" fill="#082442" />
              <rect x="46" y="14" width="4" height="4" fill="#e0f2fe" />
            </g>
          )}
        </svg>

        {typeof badgeCount === 'number' && badgeCount > 0 && (
          <span className="pointer-events-none absolute top-1.5 right-2 px-1.5 py-0.5 rounded-[5px] bg-[#059669] border border-[#a7f3d0]/85 text-[#ecfdf5] text-[10px] font-mono-num font-black leading-none shadow">
            {badgeCount}
          </span>
        )}
      </button>
    );
  }
);

HubVisualBannerButton.displayName = 'HubVisualBannerButton';
