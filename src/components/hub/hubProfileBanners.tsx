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
 * Ultra-distinctive pixel-art navigation icon banner buttons.
 * Features high-craft pixel iconography, crisp multi-layered beveled framing,
 * smooth glass polishing sheen reflections, and tactile responsive states.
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
            accent: active ? '#6ee7b7' : '#34d399',
            rim: active ? '#a7f3d0' : '#10b981',
            mid: '#059669',
            dark: '#042419',
            bgTop: '#083324',
            bgBot: '#03140e',
            glow: 'shadow-[0_0_20px_rgba(52,211,153,0.38),inset_0_1px_0_rgba(255,255,255,0.25)]',
            borderClass: active ? 'border-[#6ee7b7]' : 'border-[#10b981]/70 hover:border-[#34d399]',
          }
        : kind === 'achievements'
          ? {
              accent: active ? '#fef08a' : '#f5b942',
              rim: active ? '#fde047' : '#d97706',
              mid: '#b45309',
              dark: '#261405',
              bgTop: '#381f08',
              bgBot: '#150a02',
              glow: 'shadow-[0_0_20px_rgba(245,185,66,0.4),inset_0_1px_0_rgba(255,255,255,0.25)]',
              borderClass: active ? 'border-[#fef08a]' : 'border-[#d97706]/70 hover:border-[#f5b942]',
            }
          : kind === 'masteries'
            ? {
                accent: active ? '#99f6e4' : '#2dd4bf',
                rim: active ? '#5eead4' : '#0d9488',
                mid: '#0f766e',
                dark: '#072426',
                bgTop: '#0a3538',
                bgBot: '#031416',
                glow: 'shadow-[0_0_20px_rgba(45,212,191,0.38),inset_0_1px_0_rgba(255,255,255,0.25)]',
                borderClass: active ? 'border-[#99f6e4]' : 'border-[#0d9488]/70 hover:border-[#2dd4bf]',
              }
            : kind === 'profile'
              ? {
                  accent: active ? '#bae6fd' : '#38bdf8',
                  rim: active ? '#7dd3fc' : '#0284c7',
                  mid: '#0369a1',
                  dark: '#082342',
                  bgTop: '#0d325e',
                  bgBot: '#051428',
                  glow: 'shadow-[0_0_20px_rgba(56,189,248,0.38),inset_0_1px_0_rgba(255,255,255,0.25)]',
                  borderClass: active ? 'border-[#bae6fd]' : 'border-[#0284c7]/70 hover:border-[#38bdf8]',
                }
              : {
                  accent: active ? '#e2e8f0' : '#7dd3fc',
                  rim: active ? '#94a3b8' : '#2563eb',
                  mid: '#1d4ed8',
                  dark: '#091c36',
                  bgTop: '#0e2b52',
                  bgBot: '#051022',
                  glow: 'shadow-[0_0_20px_rgba(125,211,252,0.35),inset_0_1px_0_rgba(255,255,255,0.22)]',
                  borderClass: active ? 'border-[#e2e8f0]' : 'border-[#2563eb]/70 hover:border-[#7dd3fc]',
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
          compact ? 'h-[54px] sm:h-[62px]' : 'h-[68px] sm:h-[78px]'
        } rounded-[10px] overflow-hidden flex items-center justify-center cursor-pointer select-none border-2 transition-all duration-150 ${
          palette.borderClass
        } ${
          active
            ? `scale-[1.01] ${palette.glow}`
            : 'hover:brightness-110 active:scale-[0.98] shadow-[0_4px_16px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.15)]'
        }`}
      >
        <svg
          viewBox="0 0 120 40"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full pixelated pointer-events-none"
          shapeRendering="crispEdges"
          aria-hidden="true"
        >
          {/* Base Structural Beveled Plate */}
          <rect x="0" y="0" width="120" height="40" fill="#02050e" />
          <rect x="1" y="1" width="118" height="38" fill={palette.dark} />
          <rect x="2" y="2" width="116" height="18" fill={palette.bgTop} />
          <rect x="2" y="20" width="116" height="18" fill={palette.bgBot} />

          {/* Top Specular Edge & Bottom Shadow Trim */}
          <rect x="2" y="2" width="116" height="1" fill={palette.accent} opacity={active ? 0.95 : 0.75} />
          <rect x="2" y="3" width="116" height="1" fill="#ffffff" opacity={active ? 0.45 : 0.22} />
          <rect x="2" y="37" width="116" height="1" fill="#010408" />

          {/* Lateral Horizon Flank Wings with Pixel Stepping */}
          <rect x="6" y="19" width="30" height="2" fill={palette.rim} opacity="0.32" />
          <rect x="14" y="22" width="22" height="1" fill={palette.mid} opacity="0.4" />
          <rect x="20" y="16" width="16" height="1" fill={palette.accent} opacity="0.3" />

          <rect x="84" y="19" width="30" height="2" fill={palette.rim} opacity="0.32" />
          <rect x="84" y="22" width="22" height="1" fill={palette.mid} opacity="0.4" />
          <rect x="84" y="16" width="16" height="1" fill={palette.accent} opacity="0.3" />

          {/* Corner Pixel Rivets */}
          <rect x="4" y="4" width="3" height="3" fill="#02050e" />
          <rect x="5" y="5" width="2" height="2" fill={palette.accent} opacity="0.9" />
          <rect x="113" y="4" width="3" height="3" fill="#02050e" />
          <rect x="113" y="5" width="2" height="2" fill={palette.accent} opacity="0.9" />

          <rect x="4" y="33" width="3" height="3" fill="#02050e" />
          <rect x="5" y="33" width="2" height="2" fill={palette.rim} opacity="0.8" />
          <rect x="113" y="33" width="3" height="3" fill="#02050e" />
          <rect x="113" y="33" width="2" height="2" fill={palette.rim} opacity="0.8" />

          {/* Center Emblem Medallion Pedestal */}
          <rect x="42" y="3" width="36" height="34" fill="#020612" />
          <rect x="43" y="4" width="34" height="32" fill={palette.bgTop} />
          <rect x="44" y="5" width="32" height="1" fill={palette.accent} opacity="0.9" />
          <rect x="44" y="6" width="32" height="1" fill="#ffffff" opacity="0.3" />
          <rect x="43" y="35" width="34" height="1" fill={palette.rim} opacity="0.85" />

          {/* Inner Pedestal Corner Notches */}
          <rect x="42" y="3" width="2" height="2" fill={palette.accent} />
          <rect x="76" y="3" width="2" height="2" fill={palette.accent} />
          <rect x="42" y="35" width="2" height="2" fill={palette.rim} />
          <rect x="76" y="35" width="2" height="2" fill={palette.rim} />

          {/* ============================================================== */}
          {/* HIGH-CRAFT PIXEL NAVIGATION ICON ARTWORK                      */}
          {/* ============================================================== */}
          {kind === 'marketplace' && (
            <g>
              {/* Grand Market Pavilion Awning */}
              {/* Awning Valance & Scallop */}
              <rect x="46" y="8" width="28" height="2" fill="#065f46" />
              <rect x="46" y="10" width="4" height="5" fill="#34d399" />
              <rect x="50" y="10" width="4" height="5" fill="#fef08a" />
              <rect x="54" y="10" width="4" height="5" fill="#10b981" />
              <rect x="58" y="10" width="4" height="5" fill="#fef08a" />
              <rect x="62" y="10" width="4" height="5" fill="#10b981" />
              <rect x="66" y="10" width="4" height="5" fill="#fef08a" />
              <rect x="70" y="10" width="4" height="5" fill="#34d399" />

              {/* Scallop bottom fringe */}
              <rect x="47" y="15" width="2" height="1" fill="#047857" />
              <rect x="51" y="15" width="2" height="1" fill="#d97706" />
              <rect x="55" y="15" width="2" height="1" fill="#047857" />
              <rect x="59" y="15" width="2" height="1" fill="#d97706" />
              <rect x="63" y="15" width="2" height="1" fill="#047857" />
              <rect x="67" y="15" width="2" height="1" fill="#d97706" />
              <rect x="71" y="15" width="2" height="1" fill="#047857" />

              {/* Wooden Stall Timber Columns */}
              <rect x="47" y="16" width="2" height="10" fill="#78350f" />
              <rect x="71" y="16" width="2" height="10" fill="#78350f" />

              {/* Hanging Brass Bazaar Lantern (Left) */}
              <rect x="45" y="17" width="1" height="2" fill="#d97706" />
              <rect x="44" y="19" width="3" height="3" fill="#f59e0b" />
              <rect x="45" y="20" width="1" height="1" fill="#fef08a" />

              {/* Golden Scales of Trade (Center) */}
              <rect x="59" y="16" width="2" height="8" fill="#fbbf24" />
              <rect x="55" y="18" width="10" height="1" fill="#fde047" />
              {/* Left Scale Pan */}
              <rect x="54" y="19" width="1" height="2" fill="#d97706" />
              <rect x="56" y="19" width="1" height="2" fill="#d97706" />
              <rect x="53" y="21" width="5" height="1" fill="#f59e0b" />
              {/* Right Scale Pan */}
              <rect x="63" y="19" width="1" height="2" fill="#d97706" />
              <rect x="65" y="19" width="1" height="2" fill="#d97706" />
              <rect x="62" y="21" width="5" height="1" fill="#f59e0b" />

              {/* Polished Merchant Countertop */}
              <rect x="46" y="25" width="28" height="4" fill="#92400e" />
              <rect x="46" y="25" width="28" height="1" fill="#f59e0b" />

              {/* Gleaming Jewels on Display */}
              {/* Crimson Ruby */}
              <rect x="50" y="23" width="3" height="3" fill="#f43f5e" />
              <rect x="51" y="23" width="1" height="1" fill="#ffffff" />
              {/* Azure Sapphire */}
              <rect x="67" y="23" width="3" height="3" fill="#38bdf8" />
              <rect x="68" y="23" width="1" height="1" fill="#ffffff" />

              {/* Gold Coin Stacks */}
              <rect x="58" y="24" width="4" height="2" fill="#fde047" />
              <rect x="58" y="24" width="4" height="1" fill="#ffffff" opacity="0.6" />
            </g>
          )}

          {kind === 'profile' && (
            <g>
              {/* Astral Explorer Helmet & Laurel Wings */}
              {/* Golden Laurel Star Wings (Flanks) */}
              <rect x="46" y="12" width="2" height="4" fill="#f59e0b" />
              <rect x="44" y="14" width="2" height="6" fill="#fde047" />
              <rect x="45" y="16" width="1" height="3" fill="#ffffff" />

              <rect x="72" y="12" width="2" height="4" fill="#f59e0b" />
              <rect x="74" y="14" width="2" height="6" fill="#fde047" />
              <rect x="74" y="16" width="1" height="3" fill="#ffffff" />

              {/* Armored Celestial Helm Crest */}
              <rect x="57" y="7" width="6" height="3" fill="#38bdf8" />
              <rect x="59" y="6" width="2" height="2" fill="#ffffff" />

              {/* Explorer Headpiece / Visor Faceplate */}
              <rect x="52" y="10" width="16" height="10" fill="#0369a1" />
              <rect x="54" y="11" width="12" height="8" fill="#0284c7" />

              {/* Glowing Cyan Holographic Visor Screen */}
              <rect x="55" y="13" width="10" height="4" fill="#38bdf8" />
              <rect x="56" y="14" width="8" height="2" fill="#bae6fd" />
              {/* Specular Glint Slit */}
              <rect x="56" y="14" width="3" height="1" fill="#ffffff" />

              {/* Armored Pauldrons & Neck Gorget */}
              <rect x="48" y="20" width="24" height="10" fill="#075985" />
              <rect x="50" y="20" width="20" height="2" fill="#38bdf8" />

              {/* Central Star Compass Medallion */}
              <rect x="58" y="23" width="4" height="4" fill="#f59e0b" />
              <rect x="59" y="22" width="2" height="6" fill="#fde047" />
              <rect x="57" y="24" width="6" height="2" fill="#fde047" />
              <rect x="59" y="24" width="2" height="2" fill="#ffffff" />

              {/* Dual Gold Rank Chevrons */}
              <rect x="51" y="24" width="4" height="1" fill="#fde047" />
              <rect x="52" y="26" width="2" height="1" fill="#f59e0b" />

              <rect x="65" y="24" width="4" height="1" fill="#fde047" />
              <rect x="66" y="26" width="2" height="1" fill="#f59e0b" />
            </g>
          )}

          {kind === 'masteries' && (
            <g>
              {/* Enchanted Farmablock Crystal & Golden Sprout */}
              <rect x="50" y="12" width="3" height="14" fill="#059669" />
              <rect x="47" y="16" width="4" height="3" fill="#34d399" />
              <rect x="52" y="14" width="4" height="3" fill="#6ee7b7" />
              <rect x="48" y="9" width="6" height="4" fill="#facc15" />
              <rect x="50" y="9" width="2" height="2" fill="#ffffff" />

              {/* Faceted Cyan Power Rune */}
              <rect x="61" y="12" width="10" height="10" fill="#0284c7" />
              <rect x="62" y="13" width="8" height="8" fill="#38bdf8" />
              <rect x="64" y="15" width="4" height="4" fill="#e0f2fe" />
              <rect x="65" y="15" width="2" height="2" fill="#ffffff" />
              <rect x="65" y="8" width="2" height="3" fill="#fde047" />
            </g>
          )}

          {kind === 'achievements' && (
            <g>
              {/* Crowned Golden Pixel Trophy */}
              <rect x="52" y="8" width="16" height="3" fill="#fef08a" />
              <rect x="50" y="11" width="3" height="7" fill="#f59e0b" />
              <rect x="67" y="11" width="3" height="7" fill="#f59e0b" />
              <rect x="53" y="11" width="14" height="8" fill="#facc15" />
              <rect x="55" y="19" width="10" height="3" fill="#eab308" />
              <rect x="59" y="22" width="2" height="4" fill="#d97706" />
              <rect x="54" y="26" width="12" height="4" fill="#b45309" />
              <rect x="55" y="26" width="10" height="1" fill="#fde047" />
              {/* Star Gleam */}
              <rect x="59" y="12" width="2" height="5" fill="#ffffff" />
              <rect x="58" y="13" width="4" height="3" fill="#ffffff" />
            </g>
          )}

          {kind === 'settings' && (
            <g>
              {/* Precision Magitech Chrono-Gear */}
              <rect x="58" y="7" width="4" height="3" fill="#7dd3fc" />
              <rect x="58" y="28" width="4" height="3" fill="#0284c7" />
              <rect x="48" y="17" width="3" height="4" fill="#7dd3fc" />
              <rect x="69" y="17" width="3" height="4" fill="#7dd3fc" />
              <rect x="51" y="10" width="3" height="3" fill="#bae6fd" />
              <rect x="66" y="10" width="3" height="3" fill="#bae6fd" />
              <rect x="51" y="25" width="3" height="3" fill="#0284c7" />
              <rect x="66" y="25" width="3" height="3" fill="#0284c7" />

              {/* Outer Gear Ring */}
              <rect x="52" y="12" width="16" height="14" fill="#38bdf8" />
              <rect x="54" y="14" width="12" height="10" fill="#07203d" />
              {/* Glowing Core Gem */}
              <rect x="57" y="16" width="6" height="6" fill="#e0f2fe" />
              <rect x="58" y="17" width="4" height="4" fill="#ffffff" />
            </g>
          )}

          {/* Smooth Crisp Glass Reflection Overlay Stripe */}
          <polygon
            points="12,2 34,2 20,38 2,38"
            fill="#ffffff"
            opacity="0.08"
          />
          <polygon
            points="36,2 48,2 34,38 22,38"
            fill="#ffffff"
            opacity="0.04"
          />
          <polygon
            points="88,2 104,2 86,38 70,38"
            fill="#ffffff"
            opacity="0.06"
          />
        </svg>

        {/* Badge Notification Counter Pill */}
        {typeof badgeCount === 'number' && badgeCount > 0 && (
          <span className="pointer-events-none absolute top-1.5 right-2 px-1.5 py-0.5 rounded-[5px] bg-[#059669] border border-[#a7f3d0] text-[#ecfdf5] text-[10px] font-mono-num font-black leading-none shadow-[0_2px_8px_rgba(0,0,0,0.6)]">
            {badgeCount}
          </span>
        )}
      </button>
    );
  }
);

HubVisualBannerButton.displayName = 'HubVisualBannerButton';
