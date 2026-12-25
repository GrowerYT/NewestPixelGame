import React from 'react';

export type HubVisualBannerKind =
  | 'marketplace'
  | 'profile'
  | 'masteries'
  | 'achievements'
  | 'settings';

export interface HubVisualBannerButtonProps {
  kind: HubVisualBannerKind;
  /** Optional texture-incorporated pixel signboard text (defaults to "Market" / "Profile" for overview destinations). */
  label?: string;
  active?: boolean;
  badgeCount?: number;
  compact?: boolean;
  testId?: string;
  ariaLabel: string;
  onClick: () => void;
}

/**
 * Hand-tuned crisp 7-row pixel-art uppercase bitmap font for texture-incorporated
 * etched metal/timber banner signboards ("MARKET", "PROFILE", etc.).
 */
export const PIXEL_BANNER_GLYPHS: Readonly<Record<string, readonly string[]>> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['####', '#...', '#...', '###.', '#...', '#...', '####'],
  F: ['####', '#...', '#...', '###.', '#...', '#...', '#...'],
  G: ['.####', '#....', '#....', '#..##', '#...#', '#...#', '.####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
  J: ['..###', '...#.', '...#.', '...#.', '#..#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#...', '#...', '#...', '#...', '#...', '#...', '####'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#..#.', '#...#', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#...#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  ' ': ['..', '..', '..', '..', '..', '..', '..'],
};

export interface PixelWordCell {
  x: number;
  y: number;
  row: number;
}

export interface PixelWordLayout {
  width: number;
  height: number;
  cells: PixelWordCell[];
}

export function computePixelWordLayout(
  text: string,
  scale = 2,
  letterGap = 2
): PixelWordLayout {
  const upper = text.trim().toUpperCase();
  const cells: PixelWordCell[] = [];
  let cursorX = 0;

  for (let i = 0; i < upper.length; i++) {
    const ch = upper[i];
    const glyph = PIXEL_BANNER_GLYPHS[ch] ?? PIXEL_BANNER_GLYPHS[' '];
    const cols = glyph[0]?.length ?? 2;

    for (let r = 0; r < glyph.length; r++) {
      const rowStr = glyph[r];
      for (let c = 0; c < rowStr.length; c++) {
        if (rowStr[c] === '#') {
          cells.push({
            x: cursorX + c * scale,
            y: r * scale,
            row: r,
          });
        }
      }
    }

    cursorX += cols * scale + (i < upper.length - 1 ? letterGap : 0);
  }

  return {
    width: cursorX,
    height: 7 * scale,
    cells,
  };
}

function resolveDefaultBannerLabel(kind: HubVisualBannerKind): string | undefined {
  if (kind === 'marketplace') return 'Market';
  if (kind === 'profile') return 'Profile';
  return undefined;
}

interface EmbossedTextPalette {
  top: string;
  mid: string;
  bot: string;
  extrude: string;
  shadow: string;
}

const PixelEmbossedSignWord: React.FC<{
  text: string;
  plaqueX: number;
  plaqueWidth: number;
  originY: number;
  scale?: number;
  letterGap?: number;
  palette: EmbossedTextPalette;
}> = React.memo(({ text, plaqueX, plaqueWidth, originY, scale = 2, letterGap = 2, palette }) => {
  const layout = computePixelWordLayout(text, scale, letterGap);
  const startX = plaqueX + Math.floor((plaqueWidth - layout.width) / 2);

  return (
    <g>
      {/* Pass 1: Deep engraved recess shadow */}
      {layout.cells.map((cell, idx) => (
        <rect
          key={`s-${idx}`}
          x={startX + cell.x + 1}
          y={originY + cell.y + 2}
          width={scale}
          height={scale}
          fill={palette.shadow}
        />
      ))}
      {/* Pass 2: 2.5D extruded underside thickness bevel */}
      {layout.cells.map((cell, idx) => (
        <rect
          key={`e-${idx}`}
          x={startX + cell.x}
          y={originY + cell.y + 1}
          width={scale}
          height={scale}
          fill={palette.extrude}
        />
      ))}
      {/* Pass 3: Sunlit multi-tone metallic/gold face */}
      {layout.cells.map((cell, idx) => (
        <rect
          key={`f-${idx}`}
          x={startX + cell.x}
          y={originY + cell.y}
          width={scale}
          height={scale}
          fill={cell.row <= 1 ? palette.top : cell.row <= 4 ? palette.mid : palette.bot}
        />
      ))}
    </g>
  );
});

PixelEmbossedSignWord.displayName = 'PixelEmbossedSignWord';

/**
 * High-craft pixel-art navigation banner buttons.
 * Overview destinations ("Market" & "Profile") integrate a 2.5D beveled emblem medallion
 * alongside a physically riveted pixel signboard plaque with embossed bitmap lettering.
 */
export const HubVisualBannerButton: React.FC<HubVisualBannerButtonProps> = React.memo(
  ({
    kind,
    label,
    active = false,
    badgeCount,
    compact = false,
    testId,
    ariaLabel,
    onClick,
  }) => {
    const resolvedLabel = label ?? resolveDefaultBannerLabel(kind);
    const hasSignboard = Boolean(resolvedLabel && (kind === 'marketplace' || kind === 'profile'));

    const palette =
      kind === 'marketplace'
        ? {
            accent: active ? '#6ee7b7' : '#34d399',
            rim: active ? '#a7f3d0' : '#10b981',
            mid: '#059669',
            dark: '#042419',
            bgTop: '#083626',
            bgBot: '#03150f',
            plaqueTop: '#06261b',
            plaqueBot: '#031610',
            plaqueGroove: '#020e0a',
            plateBgClass: 'bg-gradient-to-b from-[#093c2a] via-[#052319] to-[#02120c]',
            glow: 'shadow-[0_0_20px_rgba(52,211,153,0.4),inset_0_1px_0_rgba(255,255,255,0.28)]',
            borderClass: active
              ? 'border-[#6ee7b7]'
              : 'border-[#10b981]/80 hover:border-[#6ee7b7]',
            focusRingClass: 'focus-visible:ring-[#6ee7b7]',
            textPalette: {
              top: '#fefce8',
              mid: '#fde047',
              bot: '#f59e0b',
              extrude: '#92400e',
              shadow: '#010504',
            } satisfies EmbossedTextPalette,
          }
        : kind === 'achievements'
          ? {
              accent: active ? '#fef08a' : '#f5b942',
              rim: active ? '#fde047' : '#d97706',
              mid: '#b45309',
              dark: '#261405',
              bgTop: '#381f08',
              bgBot: '#150a02',
              plaqueTop: '#2b1605',
              plaqueBot: '#140902',
              plaqueGroove: '#0d0601',
              plateBgClass: 'bg-gradient-to-b from-[#381f08] via-[#261405] to-[#150a02]',
              glow: 'shadow-[0_0_20px_rgba(245,185,66,0.4),inset_0_1px_0_rgba(255,255,255,0.25)]',
              borderClass: active
                ? 'border-[#fef08a]'
                : 'border-[#d97706]/70 hover:border-[#f5b942]',
              focusRingClass: 'focus-visible:ring-[#fde047]',
              textPalette: {
                top: '#fefce8',
                mid: '#fde047',
                bot: '#f59e0b',
                extrude: '#92400e',
                shadow: '#050201',
              } satisfies EmbossedTextPalette,
            }
          : kind === 'masteries'
            ? {
                accent: active ? '#99f6e4' : '#2dd4bf',
                rim: active ? '#5eead4' : '#0d9488',
                mid: '#0f766e',
                dark: '#072426',
                bgTop: '#0a3538',
                bgBot: '#031416',
                plaqueTop: '#07292c',
                plaqueBot: '#031416',
                plaqueGroove: '#020b0d',
                plateBgClass: 'bg-gradient-to-b from-[#0a3538] via-[#072426] to-[#031416]',
                glow: 'shadow-[0_0_20px_rgba(45,212,191,0.38),inset_0_1px_0_rgba(255,255,255,0.25)]',
                borderClass: active
                  ? 'border-[#99f6e4]'
                  : 'border-[#0d9488]/70 hover:border-[#2dd4bf]',
                focusRingClass: 'focus-visible:ring-[#5eead4]',
                textPalette: {
                  top: '#f0fdfa',
                  mid: '#99f6e4',
                  bot: '#2dd4bf',
                  extrude: '#0f766e',
                  shadow: '#010607',
                } satisfies EmbossedTextPalette,
              }
            : kind === 'profile'
              ? {
                  accent: active ? '#bae6fd' : '#38bdf8',
                  rim: active ? '#7dd3fc' : '#0284c7',
                  mid: '#0369a1',
                  dark: '#082342',
                  bgTop: '#0d3462',
                  bgBot: '#05152b',
                  plaqueTop: '#082345',
                  plaqueBot: '#041226',
                  plaqueGroove: '#020a17',
                  plateBgClass: 'bg-gradient-to-b from-[#0e3869] via-[#082242] to-[#041124]',
                  glow: 'shadow-[0_0_20px_rgba(56,189,248,0.4),inset_0_1px_0_rgba(255,255,255,0.28)]',
                  borderClass: active
                    ? 'border-[#bae6fd]'
                    : 'border-[#0284c7]/80 hover:border-[#7dd3fc]',
                  focusRingClass: 'focus-visible:ring-[#7dd3fc]',
                  textPalette: {
                    top: '#ffffff',
                    mid: '#bae6fd',
                    bot: '#38bdf8',
                    extrude: '#0369a1',
                    shadow: '#01040c',
                  } satisfies EmbossedTextPalette,
                }
              : {
                  accent: active ? '#e2e8f0' : '#7dd3fc',
                  rim: active ? '#94a3b8' : '#2563eb',
                  mid: '#1d4ed8',
                  dark: '#091c36',
                  bgTop: '#0e2b52',
                  bgBot: '#051022',
                  plaqueTop: '#0a2140',
                  plaqueBot: '#040e1f',
                  plaqueGroove: '#020711',
                  plateBgClass: 'bg-gradient-to-b from-[#0e2b52] via-[#091c36] to-[#051022]',
                  glow: 'shadow-[0_0_20px_rgba(125,211,252,0.35),inset_0_1px_0_rgba(255,255,255,0.22)]',
                  borderClass: active
                    ? 'border-[#e2e8f0]'
                    : 'border-[#2563eb]/70 hover:border-[#7dd3fc]',
                  focusRingClass: 'focus-visible:ring-[#93c5fd]',
                  textPalette: {
                    top: '#f8fafc',
                    mid: '#cbd5e1',
                    bot: '#94a3b8',
                    extrude: '#1e3a8a',
                    shadow: '#02050e',
                  } satisfies EmbossedTextPalette,
                };

    return (
      <button
        type="button"
        data-testid={testId}
        data-banner-label={resolvedLabel}
        aria-label={ariaLabel}
        aria-pressed={active}
        title={ariaLabel}
        onClick={onClick}
        className={`group hub-press-btn relative w-full ${
          compact ? 'h-[56px] sm:h-[64px]' : 'h-[70px] sm:h-[82px]'
        } rounded-[10px] overflow-hidden flex items-center justify-center cursor-pointer select-none border-2 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-offset-[#020612] ${
          palette.focusRingClass
        } ${palette.borderClass} ${hasSignboard ? palette.plateBgClass : ''} ${
          active
            ? `scale-[1.01] ${palette.glow}`
            : 'hover:brightness-110 active:scale-[0.98] shadow-[0_4px_16px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.2),inset_0_-3px_0_rgba(0,0,0,0.45)]'
        }`}
      >
        {resolvedLabel && <span className="sr-only">{resolvedLabel}</span>}

        {hasSignboard && resolvedLabel ? (
          <>
            {/* Full-Bleed Architectural Pixel Plate Backdrops & Pinned Corner Rivets */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[2px] opacity-80"
              style={{
                background: `linear-gradient(90deg, transparent 0%, ${palette.accent} 20%, #ffffff 50%, ${palette.accent} 80%, transparent 100%)`,
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-2 top-1/2 -translate-y-1/2 h-[2px] opacity-25"
              style={{ backgroundColor: palette.rim }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-[0.07]"
              style={{
                background:
                  'linear-gradient(112deg, transparent 14%, #ffffff 14%, #ffffff 22%, transparent 22%, transparent 74%, #ffffff 74%, #ffffff 80%, transparent 80%)',
              }}
            />

            {/* Crisp Corner Pixel Rivets pinned cleanly to the outer frame */}
            <svg
              viewBox="0 0 6 6"
              className="pointer-events-none absolute top-1 left-1 w-2 h-2 pixelated"
              shapeRendering="crispEdges"
              aria-hidden="true"
            >
              <rect x="0" y="0" width="5" height="5" fill="#02050e" />
              <rect x="1" y="1" width="3" height="3" fill={palette.rim} />
              <rect x="1" y="1" width="2" height="1" fill={palette.accent} />
            </svg>
            <svg
              viewBox="0 0 6 6"
              className="pointer-events-none absolute top-1 right-1 w-2 h-2 pixelated"
              shapeRendering="crispEdges"
              aria-hidden="true"
            >
              <rect x="1" y="0" width="5" height="5" fill="#02050e" />
              <rect x="2" y="1" width="3" height="3" fill={palette.rim} />
              <rect x="2" y="1" width="2" height="1" fill={palette.accent} />
            </svg>
            <svg
              viewBox="0 0 6 6"
              className="pointer-events-none absolute bottom-1 left-1 w-2 h-2 pixelated"
              shapeRendering="crispEdges"
              aria-hidden="true"
            >
              <rect x="0" y="1" width="5" height="5" fill="#02050e" />
              <rect x="1" y="2" width="3" height="3" fill={palette.mid} />
              <rect x="1" y="2" width="2" height="1" fill={palette.rim} />
            </svg>
            <svg
              viewBox="0 0 6 6"
              className="pointer-events-none absolute bottom-1 right-1 w-2 h-2 pixelated"
              shapeRendering="crispEdges"
              aria-hidden="true"
            >
              <rect x="1" y="1" width="5" height="5" fill="#02050e" />
              <rect x="2" y="2" width="3" height="3" fill={palette.mid} />
              <rect x="2" y="2" width="2" height="1" fill={palette.rim} />
            </svg>

            {/* Centered 1:1 Pixel-Art Medallion + Riveted Texture-Incorporated Signboard Plaque */}
            <svg
              viewBox="0 0 132 38"
              preserveAspectRatio="xMidYMid meet"
              className="relative z-10 w-full h-full px-2 py-1 pixelated pointer-events-none"
              shapeRendering="crispEdges"
              aria-hidden="true"
            >
              {/* Left 2.5D Beveled Emblem Medallion Pedestal */}
              <rect x="3" y="2" width="34" height="34" fill="#020612" />
              <rect x="4" y="3" width="32" height="32" fill={palette.bgTop} />
              <rect x="4" y="19" width="32" height="16" fill={palette.bgBot} />
              <rect x="5" y="3" width="30" height="1" fill={palette.accent} opacity="0.95" />
              <rect x="5" y="4" width="30" height="1" fill="#ffffff" opacity="0.28" />
              {/* Lower-right 2.5D thickness shadow */}
              <rect x="4" y="33" width="32" height="2" fill={palette.dark} />
              <rect x="35" y="4" width="1" height="30" fill={palette.dark} />
              <rect x="4" y="34" width="32" height="1" fill={palette.rim} opacity="0.8" />
              {/* Medallion corner studs */}
              <rect x="3" y="2" width="2" height="2" fill={palette.accent} />
              <rect x="35" y="2" width="2" height="2" fill={palette.accent} />
              <rect x="3" y="34" width="2" height="2" fill={palette.rim} />
              <rect x="35" y="34" width="2" height="2" fill={palette.rim} />

              {/* Riveted Architectural Connector Struts linking Medallion -> Signboard */}
              <rect x="37" y="10" width="4" height="3" fill="#020612" />
              <rect x="37" y="11" width="4" height="1" fill={palette.rim} />
              <rect x="37" y="25" width="4" height="3" fill="#020612" />
              <rect x="37" y="26" width="4" height="1" fill={palette.rim} />

              {/* Right Texture-Incorporated 2.5D Signboard Plaque */}
              <rect x="41" y="3" width="88" height="32" fill="#020612" />
              {/* Raised metallic bezel */}
              <rect x="42" y="4" width="86" height="30" fill={palette.rim} />
              <rect x="42" y="4" width="86" height="1" fill={palette.accent} />
              <rect x="42" y="5" width="1" height="28" fill={palette.accent} opacity="0.8" />
              <rect x="42" y="33" width="86" height="1" fill="#020612" opacity="0.85" />
              <rect x="127" y="5" width="1" height="28" fill="#020612" opacity="0.7" />
              {/* Recessed engraved signboard well */}
              <rect x="44" y="6" width="82" height="26" fill={palette.plaqueTop} />
              <rect x="44" y="19" width="82" height="13" fill={palette.plaqueBot} />
              {/* Subtle horizontal fluted surface texture lines */}
              <rect x="44" y="9" width="82" height="1" fill={palette.plaqueGroove} opacity="0.32" />
              <rect x="44" y="13" width="82" height="1" fill={palette.plaqueGroove} opacity="0.28" />
              <rect x="44" y="17" width="82" height="1" fill={palette.plaqueGroove} opacity="0.32" />
              <rect x="44" y="21" width="82" height="1" fill={palette.plaqueGroove} opacity="0.28" />
              <rect x="44" y="25" width="82" height="1" fill={palette.plaqueGroove} opacity="0.35" />
              {/* Inner recess top shadow & lower catchlight */}
              <rect x="44" y="6" width="82" height="1" fill="#01040a" opacity="0.7" />
              <rect x="44" y="7" width="1" height="24" fill="#01040a" opacity="0.45" />
              <rect x="44" y="31" width="82" height="1" fill={palette.accent} opacity="0.3" />

              {/* 4 Corner Mounting Nails inside Plaque */}
              <rect x="45" y="7" width="2" height="2" fill={kind === 'marketplace' ? '#f59e0b' : palette.accent} />
              <rect x="45" y="7" width="1" height="1" fill="#ffffff" opacity="0.8" />
              <rect x="123" y="7" width="2" height="2" fill={kind === 'marketplace' ? '#f59e0b' : palette.accent} />
              <rect x="123" y="7" width="1" height="1" fill="#ffffff" opacity="0.8" />
              <rect x="45" y="29" width="2" height="2" fill={kind === 'marketplace' ? '#d97706' : palette.rim} />
              <rect x="123" y="29" width="2" height="2" fill={kind === 'marketplace' ? '#d97706' : palette.rim} />

              {/* Left Pixel Emblem Artwork (Marketplace Pavilion / Profile Explorer Helm) */}
              {kind === 'marketplace' && (
                <g transform="translate(-40, -1)">
                  {/* Grand Market Pavilion Awning */}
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

                  {/* Hanging Brass Bazaar Lantern */}
                  <rect x="45" y="17" width="1" height="2" fill="#d97706" />
                  <rect x="44" y="19" width="3" height="3" fill="#f59e0b" />
                  <rect x="45" y="20" width="1" height="1" fill="#fef08a" />

                  {/* Golden Scales of Trade */}
                  <rect x="59" y="16" width="2" height="8" fill="#fbbf24" />
                  <rect x="55" y="18" width="10" height="1" fill="#fde047" />
                  <rect x="54" y="19" width="1" height="2" fill="#d97706" />
                  <rect x="56" y="19" width="1" height="2" fill="#d97706" />
                  <rect x="53" y="21" width="5" height="1" fill="#f59e0b" />
                  <rect x="63" y="19" width="1" height="2" fill="#d97706" />
                  <rect x="65" y="19" width="1" height="2" fill="#d97706" />
                  <rect x="62" y="21" width="5" height="1" fill="#f59e0b" />

                  {/* Polished Merchant Countertop */}
                  <rect x="46" y="25" width="28" height="4" fill="#92400e" />
                  <rect x="46" y="25" width="28" height="1" fill="#f59e0b" />
                  <rect x="46" y="29" width="28" height="1" fill="#451a03" />

                  {/* Gleaming Jewels & Coins */}
                  <rect x="50" y="23" width="3" height="3" fill="#f43f5e" />
                  <rect x="51" y="23" width="1" height="1" fill="#ffffff" />
                  <rect x="67" y="23" width="3" height="3" fill="#38bdf8" />
                  <rect x="68" y="23" width="1" height="1" fill="#ffffff" />
                  <rect x="58" y="24" width="4" height="2" fill="#fde047" />
                  <rect x="58" y="24" width="4" height="1" fill="#ffffff" opacity="0.6" />
                </g>
              )}

              {kind === 'profile' && (
                <g transform="translate(-40, -1)">
                  {/* Golden Laurel Star Wings */}
                  <rect x="46" y="12" width="2" height="4" fill="#f59e0b" />
                  <rect x="44" y="14" width="2" height="6" fill="#fde047" />
                  <rect x="45" y="16" width="1" height="3" fill="#ffffff" />

                  <rect x="72" y="12" width="2" height="4" fill="#f59e0b" />
                  <rect x="74" y="14" width="2" height="6" fill="#fde047" />
                  <rect x="74" y="16" width="1" height="3" fill="#ffffff" />

                  {/* Armored Celestial Helm Crest */}
                  <rect x="57" y="7" width="6" height="3" fill="#38bdf8" />
                  <rect x="59" y="6" width="2" height="2" fill="#ffffff" />

                  {/* Explorer Visor Faceplate */}
                  <rect x="52" y="10" width="16" height="10" fill="#0369a1" />
                  <rect x="54" y="11" width="12" height="8" fill="#0284c7" />

                  {/* Glowing Cyan Holographic Visor */}
                  <rect x="55" y="13" width="10" height="4" fill="#38bdf8" />
                  <rect x="56" y="14" width="8" height="2" fill="#bae6fd" />
                  <rect x="56" y="14" width="3" height="1" fill="#ffffff" />

                  {/* Armored Pauldrons & Chestplate */}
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

              {/* 2.5D Embossed Pixel-Art Word Etched Directly Into Signboard */}
              <PixelEmbossedSignWord
                text={resolvedLabel}
                plaqueX={44}
                plaqueWidth={82}
                originY={9}
                scale={2}
                letterGap={2}
                palette={palette.textPalette}
              />

              {/* Thematic Inlaid Pixel Filigree Underline */}
              {kind === 'marketplace' ? (
                <g>
                  <rect x="52" y="27" width="28" height="1" fill="#10b981" opacity="0.85" />
                  <rect x="56" y="28" width="24" height="1" fill="#047857" opacity="0.7" />
                  <rect x="90" y="27" width="28" height="1" fill="#10b981" opacity="0.85" />
                  <rect x="90" y="28" width="24" height="1" fill="#047857" opacity="0.7" />
                  {/* Centered Emerald & Gold Clasp */}
                  <rect x="82" y="27" width="6" height="1" fill="#f59e0b" />
                  <rect x="84" y="26" width="2" height="3" fill="#fde047" />
                  <rect x="84" y="27" width="2" height="1" fill="#ffffff" />
                </g>
              ) : (
                <g>
                  <rect x="52" y="27" width="28" height="1" fill="#38bdf8" opacity="0.85" />
                  <rect x="56" y="28" width="24" height="1" fill="#0369a1" opacity="0.7" />
                  <rect x="90" y="27" width="28" height="1" fill="#38bdf8" opacity="0.85" />
                  <rect x="90" y="28" width="24" height="1" fill="#0369a1" opacity="0.7" />
                  {/* Centered Astral Star Pip */}
                  <rect x="82" y="27" width="6" height="1" fill="#fde047" />
                  <rect x="84" y="26" width="2" height="3" fill="#bae6fd" />
                  <rect x="84" y="27" width="2" height="1" fill="#ffffff" />
                </g>
              )}
            </svg>
          </>
        ) : (
          /* Compact Icon-Only Pixel Banner (Profile Sub-Tabs: Masteries, Achievements, Settings) */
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
            <polygon points="12,2 34,2 20,38 2,38" fill="#ffffff" opacity="0.08" />
            <polygon points="36,2 48,2 34,38 22,38" fill="#ffffff" opacity="0.04" />
            <polygon points="88,2 104,2 86,38 70,38" fill="#ffffff" opacity="0.06" />
          </svg>
        )}

        {/* Badge Notification Counter */}
        {typeof badgeCount === 'number' && badgeCount > 0 && (
          <span className="pointer-events-none absolute top-1 right-1.5 z-20 px-1.5 py-0.5 rounded-[5px] bg-[#059669] border border-[#a7f3d0] text-[#ecfdf5] text-[10px] font-mono-num font-black leading-none shadow-[0_2px_8px_rgba(0,0,0,0.7)]">
            {badgeCount}
          </span>
        )}
      </button>
    );
  }
);

HubVisualBannerButton.displayName = 'HubVisualBannerButton';
