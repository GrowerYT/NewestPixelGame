import React from 'react';
import { formatHudNumber } from '../../game/format.ts';
import { CompactLevelProgressRail } from './profileHudTextures.tsx';

export interface PixelBackpackBannerButtonProps {
  active: boolean;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

/**
 * Full-scale 2.5D pixel-art graphical texture banner for the Toolbar Inventory toggle.
 * Fills the entire container limit with a handcrafted riveted backpack emblem plate
 * (closed latched field satchel when closed; luminous brass-lit open satchel when active).
 */
export const PixelBackpackBannerButton: React.FC<PixelBackpackBannerButtonProps> = React.memo(
  ({ active, onClick }) => {
    const outerFrame = active ? '#fbbf24' : '#38bdf8';
    const outerShadow = active ? '#78350f' : '#082f49';
    const plateBgTop = active ? '#3b240b' : '#0c2342';
    const plateBgBot = active ? '#1a0f04' : '#051021';
    const rivetHi = active ? '#fef08a' : '#bae6fd';
    const rivetLo = active ? '#b45309' : '#0284c7';

    return (
      <button
        type="button"
        tabIndex={-1}
        data-testid="hud-backpack-button"
        aria-label="Backpack Inventory Toggle"
        aria-expanded={active}
        title={active ? 'Close Backpack Inventory' : 'Open Backpack Inventory'}
        onClick={onClick}
        className={`group relative w-[50px] h-[50px] sm:w-[56px] sm:h-[56px] shrink-0 overflow-hidden rounded-[9px] border-2 transition-transform duration-150 active:scale-95 touch-none select-none cursor-pointer ${
          active
            ? 'border-[#fde047] shadow-[0_0_16px_rgba(250,204,21,0.5),inset_0_1px_0_rgba(255,255,255,0.35)]'
            : 'border-[#38bdf8]/80 hover:border-[#7dd3fc] shadow-[0_4px_12px_rgba(2,6,23,0.72),inset_0_1px_0_rgba(255,255,255,0.22)]'
        }`}
      >
        <svg
          viewBox="0 0 32 32"
          className="h-full w-full block"
          shapeRendering="crispEdges"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="bagBannerPlateGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={plateBgTop} />
              <stop offset="100%" stopColor={plateBgBot} />
            </linearGradient>
          </defs>

          {/* Full-bleed 2.5D Metallic Plate Backing */}
          <rect x="0" y="0" width="32" height="32" fill={outerShadow} />
          <rect x="1" y="1" width="30" height="30" fill="url(#bagBannerPlateGrad)" />

          {/* Top Specular Edge & Inner Trim Groove */}
          <rect x="2" y="1" width="28" height="1" fill={outerFrame} opacity="0.8" />
          <rect x="2" y="29" width="28" height="1" fill="#020617" opacity="0.85" />
          <rect x="2" y="2" width="28" height="28" fill="none" stroke={outerFrame} strokeOpacity="0.24" strokeWidth="1" />

          {/* 4 Recessed Corner Rivets */}
          <rect x="2" y="2" width="2" height="2" fill={rivetLo} />
          <rect x="2" y="2" width="1" height="1" fill={rivetHi} />
          <rect x="28" y="2" width="2" height="2" fill={rivetLo} />
          <rect x="28" y="2" width="1" height="1" fill={rivetHi} />
          <rect x="2" y="28" width="2" height="2" fill={rivetLo} />
          <rect x="2" y="28" width="1" height="1" fill={rivetHi} />
          <rect x="28" y="28" width="2" height="2" fill={rivetLo} />
          <rect x="28" y="28" width="1" height="1" fill={rivetHi} />

          {/* Subtle Diagonal Brushed Metal Sheen */}
          <rect x="6" y="4" width="20" height="24" fill={active ? '#451a03' : '#081a33'} opacity="0.45" />

          {/* 2.5D Leather & Brass Satchel Icon Scaled Large Across the Banner */}
          {/* Top Carry Loop */}
          <rect x="12" y="4" width="8" height="2" fill="#78350f" />
          <rect x="13" y="4" width="6" height="1" fill="#d97706" />

          {/* Backpack Silhouette Shadow Outline */}
          <rect x="7" y="7" width="18" height="19" fill="#090d16" />
          <rect x="6" y="9" width="20" height="15" fill="#090d16" />

          {/* Side Utility Pouches */}
          <rect x="6" y="14" width="3" height="9" fill="#78350f" />
          <rect x="7" y="15" width="2" height="7" fill="#b45309" />
          <rect x="23" y="14" width="3" height="9" fill="#78350f" />
          <rect x="23" y="15" width="2" height="7" fill="#b45309" />

          {/* Main Weathered Leather Pack Body */}
          <rect x="8" y="8" width="16" height="17" fill="#92400e" />
          <rect x="9" y="9" width="14" height="15" fill="#b45309" />

          {active ? (
            <>
              {/* Active Open-Flap State Revealing Warm Glowing Loot Interior */}
              <rect x="9" y="6" width="14" height="5" fill="#78350f" />
              <rect x="10" y="6" width="12" height="3" fill="#d97706" />
              {/* Luminous Golden-Teal Interior Opening */}
              <rect x="10" y="10" width="12" height="5" fill="#0f172a" />
              <rect x="11" y="11" width="10" height="3" fill="#fde047" />
              <rect x="12" y="11" width="4" height="2" fill="#5eead4" />
              <rect x="17" y="12" width="3" height="2" fill="#ffffff" />
            </>
          ) : (
            <>
              {/* Resting Sealed Top Flap with Specular Ridge */}
              <rect x="8" y="7" width="16" height="7" fill="#92400e" />
              <rect x="9" y="8" width="14" height="5" fill="#d97706" />
              <rect x="10" y="8" width="12" height="2" fill="#f59e0b" />
              <rect x="11" y="8" width="10" height="1" fill="#fde68a" />
              {/* Dual Vertical Harness Straps + Brass Buckles */}
              <rect x="11" y="9" width="2" height="8" fill="#451a03" />
              <rect x="19" y="9" width="2" height="8" fill="#451a03" />
              <rect x="11" y="13" width="2" height="3" fill="#fbbf24" />
              <rect x="19" y="13" width="2" height="3" fill="#fbbf24" />
              <rect x="11" y="13" width="1" height="1" fill="#fef08a" />
              <rect x="19" y="13" width="1" height="1" fill="#fef08a" />
            </>
          )}

          {/* Lower Front Stitched Pocket */}
          <rect x="10" y="17" width="12" height="7" fill="#78350f" />
          <rect x="11" y="18" width="10" height="5" fill="#92400e" />
          <rect x="11" y="18" width="10" height="1" fill="#d97706" />
          {/* Center Brass Clasp Gem */}
          <rect x="14" y="15" width="4" height="4" fill="#451a03" />
          <rect x="15" y="16" width="2" height="2" fill={active ? '#5eead4' : '#fde047'} />
        </svg>
      </button>
    );
  }
);

PixelBackpackBannerButton.displayName = 'PixelBackpackBannerButton';

export interface PixelPlayerCardBannerProps {
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  playerName: string;
  level: number;
  levelXpPct: number;
  isAdmin: boolean;
  isPortrait: boolean;
  xpPulseActive: boolean;
  playerLevelUpActive: boolean;
  onClick: () => void;
}

/**
 * Custom 2.5D Engraved Brass & Obsidian Graphical Texture Banner for the Top-Left Player Card.
 * Preserves ref & testids while replacing flat glass boxes with bespoke ornamental metalwork,
 * corner rivets, crest housing, embossed nameplate, level gem medallion, and embedded XP rail.
 */
export const PixelPlayerCardBanner: React.FC<PixelPlayerCardBannerProps> = React.memo(
  ({
    triggerRef,
    playerName,
    level,
    levelXpPct,
    isAdmin,
    isPortrait,
    xpPulseActive,
    playerLevelUpActive,
    onClick,
  }) => {
    const outerBorder = isAdmin
      ? 'border-[#f59e0b] shadow-[0_0_20px_rgba(245,158,11,0.34),0_6px_18px_rgba(2,6,23,0.85),inset_0_1px_0_rgba(254,240,138,0.45)]'
      : 'border-[#d97706]/85 hover:border-[#fbbf24] shadow-[0_0_18px_rgba(56,189,248,0.22),0_6px_18px_rgba(2,6,23,0.85),inset_0_1px_0_rgba(254,240,138,0.32)]';

    const innerRim = isAdmin ? 'border-[#fde047]/45' : 'border-[#38bdf8]/45';

    return (
      <button
        type="button"
        ref={triggerRef}
        data-testid="hud-player-profile-trigger"
        aria-label={`Open profile for ${playerName}`}
        title={`Profile: ${playerName} (Tap to open)`}
        onClick={onClick}
        className={`pointer-events-auto group cursor-pointer animate-hud-slide-down relative inline-flex items-center rounded-[10px] border-2 bg-gradient-to-b from-[#17121b] via-[#0b1324] to-[#050914] p-[2px] select-none transition-transform duration-150 active:scale-[0.98] ${outerBorder} ${
          isPortrait
            ? 'min-h-[48px] min-w-[172px]'
            : 'min-h-[54px] min-w-[224px]'
        }`}
      >
        {/* Ornate Corner Brass Brackets + Rivets */}
        <span aria-hidden="true" className="pointer-events-none absolute -top-1 -left-1 h-2.5 w-2.5 rounded-[2px] border border-[#fde68a] bg-[#b45309] flex items-center justify-center">
          <span className="h-[2px] w-[2px] bg-[#fef08a]" />
        </span>
        <span aria-hidden="true" className="pointer-events-none absolute -top-1 -right-1 h-2.5 w-2.5 rounded-[2px] border border-[#fde68a] bg-[#b45309] flex items-center justify-center">
          <span className="h-[2px] w-[2px] bg-[#fef08a]" />
        </span>
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-1 -left-1 h-2.5 w-2.5 rounded-[2px] border border-[#fde68a] bg-[#78350f] flex items-center justify-center">
          <span className="h-[2px] w-[2px] bg-[#fcd34d]" />
        </span>
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-1 -right-1 h-2.5 w-2.5 rounded-[2px] border border-[#fde68a] bg-[#78350f] flex items-center justify-center">
          <span className="h-[2px] w-[2px] bg-[#fcd34d]" />
        </span>

        {/* Inner Engraved Texture Plate */}
        <span
          className={`relative z-10 flex flex-col w-full rounded-[7px] border ${innerRim} bg-[linear-gradient(180deg,rgba(22,33,56,0.94)_0%,rgba(8,14,28,0.97)_60%,rgba(4,8,16,0.99)_100%)] overflow-hidden ${
            isPortrait ? 'gap-1 px-2 py-1.5' : 'gap-1.5 px-2.5 py-1.5'
          }`}
        >
          {/* Decorative Metallic Header Specular Strip */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#fde68a]/45 to-transparent"
          />

          <span className={`relative flex items-center w-full ${isPortrait ? 'gap-1.5' : 'gap-2'}`}>
            {/* Octagonal Beveled Crest Socket */}
            <span
              className={`relative flex items-center justify-center shrink-0 rounded-[6px] border ${
                isAdmin
                  ? 'border-[#fbbf24] bg-gradient-to-b from-[#3b2207] to-[#170d02] shadow-[inset_0_0_8px_rgba(250,204,21,0.35)]'
                  : 'border-[#d97706]/85 bg-gradient-to-b from-[#13294b] to-[#061121] shadow-[inset_0_0_8px_rgba(56,189,248,0.3)]'
              } ${isPortrait ? 'w-7 h-7' : 'w-8 h-8'}`}
            >
              <img
                src="/assets/ui/hud/profile-crest-emblem.png"
                alt=""
                aria-hidden="true"
                draggable={false}
                className={`hud-pixel-art select-none ${isPortrait ? 'w-5 h-5' : 'w-6 h-6'}`}
              />
            </span>

            {/* Etched Metallic Nameplate Plaque */}
            <span
              className={`flex-1 min-w-0 inline-flex items-center rounded-[5px] border ${
                isAdmin
                  ? 'border-[#f59e0b]/55 bg-[#1c1205]/85'
                  : 'border-[#334155] bg-[#070f1e]/90 shadow-[inset_0_1px_2px_rgba(0,0,0,0.85)]'
              } ${isPortrait ? 'h-7 px-1.5' : 'h-8 px-2'}`}
            >
              <span
                className={`font-display font-bold tracking-wide truncate max-w-[105px] sm:max-w-[145px] hud-pixel-text-shadow leading-none ${
                  isAdmin ? 'text-[#fef08a]' : 'text-[#f8fafc]'
                } ${isPortrait ? 'text-[11.5px]' : 'text-[13px]'}`}
              >
                {playerName || 'Explorer'}
              </span>
            </span>

            {/* Faceted Level Medallion */}
            <span
              className={`inline-flex items-center justify-center shrink-0 rounded-[5px] border border-[#f59e0b]/85 bg-gradient-to-b from-[#78350f]/90 to-[#3b1904]/95 shadow-[inset_0_1px_0_rgba(254,240,138,0.35)] ${
                isPortrait ? 'h-7 px-1.5' : 'h-8 px-2'
              }`}
            >
              <span
                className={`font-mono-num font-black text-[#fde68a] tabular-nums leading-none hud-pixel-text-shadow ${
                  isPortrait ? 'text-[10px]' : 'text-[11px]'
                }`}
              >
                Lv.{formatHudNumber(level)}
              </span>
            </span>
          </span>

          {/* Integrated Hard-Edged Pixel XP Progress Rail */}
          <CompactLevelProgressRail
            pct={levelXpPct}
            isAdmin={isAdmin}
            xpPulseActive={xpPulseActive}
            playerLevelUpActive={playerLevelUpActive}
          />
        </span>
      </button>
    );
  }
);

PixelPlayerCardBanner.displayName = 'PixelPlayerCardBanner';
