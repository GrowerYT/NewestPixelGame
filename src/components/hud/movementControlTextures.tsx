import React from 'react';

export interface PixelMoveArrowTextureProps {
  direction: 'left' | 'right';
  pressed?: boolean;
  className?: string;
}

/**
 * Custom beveled pixel-art directional pad button template for mobile movement controls.
 * Renders a crisp 24x24 pixel housing plate, specular bevel rim, recessed inner well,
 * and glowing cyan directional arrow with depth shift on press.
 */
export const PixelMoveArrowTexture: React.FC<PixelMoveArrowTextureProps> = React.memo(
  ({ direction, pressed = false, className = 'w-full h-full' }) => {
    const outerBorder = pressed ? '#7dd3fc' : '#38bdf8';
    const outerOpacity = pressed ? 0.95 : 0.42;
    const plateBg = pressed ? '#0b3559' : '#061022';
    const plateOpacity = pressed ? 0.80 : 0.46;
    const topBevel = pressed ? '#e0f2fe' : '#7dd3fc';
    const bottomBevel = pressed ? '#0369a1' : '#040a15';
    const arrowMain = pressed ? '#e0f2fe' : '#7dd3fc';
    const arrowLight = pressed ? '#ffffff' : '#bae6fd';
    const arrowDark = pressed ? '#0ea5e9' : '#0284c7';
    const yShift = pressed ? 1 : 0;

    return (
      <svg
        viewBox="0 0 24 24"
        className={`${className} pixelated pointer-events-none select-none`}
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {/* Subtle dark pixel outer silhouette */}
        <rect x="2" y="1" width="20" height="22" fill="#030712" opacity={pressed ? 0.72 : 0.4} />
        <rect x="1" y="2" width="22" height="20" fill="#030712" opacity={pressed ? 0.72 : 0.4} />

        {/* Beveled glass frame */}
        <rect x="2" y="2" width="20" height="20" fill={outerBorder} opacity={outerOpacity} />
        <rect x="3" y="2" width="18" height="1" fill={topBevel} opacity={pressed ? 0.95 : 0.55} />
        <rect x="3" y="21" width="18" height="1" fill={bottomBevel} opacity={0.7} />

        {/* Translucent recessed core plate */}
        <rect x="3" y={3 + yShift} width="18" height={18 - yShift} fill={plateBg} opacity={plateOpacity} />
        <rect x="4" y={4 + yShift} width="16" height="1" fill="#38bdf8" opacity={pressed ? 0.35 : 0.16} />

        {/* Corner pixel rivets */}
        <rect x="4" y="4" width="1" height="1" fill="#7dd3fc" opacity={pressed ? 0.9 : 0.48} />
        <rect x="19" y="4" width="1" height="1" fill="#7dd3fc" opacity={pressed ? 0.9 : 0.48} />
        <rect x="4" y="19" width="1" height="1" fill="#38bdf8" opacity={pressed ? 0.8 : 0.35} />
        <rect x="19" y="19" width="1" height="1" fill="#38bdf8" opacity={pressed ? 0.8 : 0.35} />

        {/* Crisp Pixel Arrow Core */}
        {direction === 'left' ? (
          <g transform={`translate(0 ${yShift})`} opacity={pressed ? 1 : 0.82}>
            <rect x="6" y="11" width="2" height="2" fill={arrowLight} />
            <rect x="8" y="9" width="2" height="6" fill={arrowLight} />
            <rect x="10" y="7" width="2" height="10" fill={arrowMain} />
            <rect x="12" y="5" width="2" height="14" fill={arrowMain} />
            <rect x="14" y="9" width="4" height="6" fill={arrowDark} />
            <rect x="14" y="9" width="3" height="2" fill={arrowMain} />
            <rect x="10" y="11" width="7" height="2" fill={arrowLight} />
          </g>
        ) : (
          <g transform={`translate(0 ${yShift})`} opacity={pressed ? 1 : 0.82}>
            <rect x="16" y="11" width="2" height="2" fill={arrowLight} />
            <rect x="14" y="9" width="2" height="6" fill={arrowLight} />
            <rect x="12" y="7" width="2" height="10" fill={arrowMain} />
            <rect x="10" y="5" width="2" height="14" fill={arrowMain} />
            <rect x="6" y="9" width="4" height="6" fill={arrowDark} />
            <rect x="7" y="9" width="3" height="2" fill={arrowMain} />
            <rect x="7" y="11" width="7" height="2" fill={arrowLight} />
          </g>
        )}
      </svg>
    );
  }
);

PixelMoveArrowTexture.displayName = 'PixelMoveArrowTexture';

export interface PixelJumpActionTextureProps {
  pressed?: boolean;
  className?: string;
}

/**
 * Custom beveled pixel-art Jump button template with upward energy chevron
 * and ghosted dark-glass aesthetic.
 */
export const PixelJumpActionTexture: React.FC<PixelJumpActionTextureProps> = React.memo(
  ({ pressed = false, className = 'w-full h-full' }) => {
    const outerBorder = pressed ? '#6ee7b7' : '#34d399';
    const outerOpacity = pressed ? 0.95 : 0.45;
    const plateBg = pressed ? '#064e3b' : '#051918';
    const plateOpacity = pressed ? 0.80 : 0.46;
    const topBevel = pressed ? '#d1fae5' : '#6ee7b7';
    const arrowMain = pressed ? '#ecfdf5' : '#6ee7b7';
    const arrowLight = pressed ? '#ffffff' : '#a7f3d0';
    const arrowDark = pressed ? '#10b981' : '#059669';
    const yShift = pressed ? 1 : 0;

    return (
      <svg
        viewBox="0 0 24 24"
        className={`${className} pixelated pointer-events-none select-none`}
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        <rect x="2" y="1" width="20" height="22" fill="#030712" opacity={pressed ? 0.72 : 0.4} />
        <rect x="1" y="2" width="22" height="20" fill="#030712" opacity={pressed ? 0.72 : 0.4} />

        <rect x="2" y="2" width="20" height="20" fill={outerBorder} opacity={outerOpacity} />
        <rect x="3" y="2" width="18" height="1" fill={topBevel} opacity={pressed ? 0.95 : 0.58} />
        <rect x="3" y="21" width="18" height="1" fill="#031210" opacity={0.7} />

        <rect x="3" y={3 + yShift} width="18" height={18 - yShift} fill={plateBg} opacity={plateOpacity} />
        <rect x="4" y={4 + yShift} width="16" height="1" fill="#34d399" opacity={pressed ? 0.35 : 0.16} />

        {/* Corner rivets */}
        <rect x="4" y="4" width="1" height="1" fill="#a7f3d0" opacity={pressed ? 0.9 : 0.48} />
        <rect x="19" y="4" width="1" height="1" fill="#a7f3d0" opacity={pressed ? 0.9 : 0.48} />
        <rect x="4" y="19" width="1" height="1" fill="#34d399" opacity={pressed ? 0.8 : 0.35} />
        <rect x="19" y="19" width="1" height="1" fill="#34d399" opacity={pressed ? 0.8 : 0.35} />

        {/* Upward Jump Chevron & Thruster Base */}
        <g transform={`translate(0 ${yShift})`} opacity={pressed ? 1 : 0.82}>
          <rect x="11" y="5" width="2" height="2" fill={arrowLight} />
          <rect x="9" y="7" width="6" height="2" fill={arrowLight} />
          <rect x="7" y="9" width="10" height="2" fill={arrowMain} />
          <rect x="5" y="11" width="14" height="2" fill={arrowMain} />
          <rect x="9" y="13" width="6" height="4" fill={arrowDark} />
          <rect x="11" y="9" width="2" height="7" fill={arrowLight} />
          {/* Launch bar base */}
          <rect x="7" y="18" width="10" height="1" fill={arrowMain} opacity="0.85" />
        </g>
      </svg>
    );
  }
);

PixelJumpActionTexture.displayName = 'PixelJumpActionTexture';

export interface PixelPunchJoystickHousingProps {
  active?: boolean;
}

/**
 * Custom ghosted dark-glass pixel-art outer housing template for the Punch/Action Joystick control.
 */
export const PixelPunchJoystickHousing: React.FC<PixelPunchJoystickHousingProps> = React.memo(
  ({ active = false }) => {
    const rim = active ? '#7dd3fc' : '#38bdf8';
    const rimOpacity = active ? 0.92 : 0.42;
    const guide = active ? '#bae6fd' : '#38bdf8';
    const tick = active ? '#e0f2fe' : '#7dd3fc';

    return (
      <svg
        viewBox="0 0 32 32"
        className="pointer-events-none absolute inset-0 w-full h-full pixelated select-none"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {/* Subtle dark pixel rim */}
        <rect x="3" y="1" width="26" height="30" fill="#030712" opacity={active ? 0.65 : 0.36} />
        <rect x="1" y="3" width="30" height="26" fill="#030712" opacity={active ? 0.65 : 0.36} />

        {/* Ghosted translucent housing interior */}
        <rect x="3" y="3" width="26" height="26" fill={active ? '#0b3559' : '#061022'} opacity={active ? 0.68 : 0.38} />
        <rect x="3" y="2" width="26" height="1" fill={rim} opacity={rimOpacity} />
        <rect x="3" y="29" width="26" height="1" fill={rim} opacity={rimOpacity} />
        <rect x="2" y="3" width="1" height="26" fill={rim} opacity={rimOpacity} />
        <rect x="29" y="3" width="1" height="26" fill={rim} opacity={rimOpacity} />

        {/* Inner dashed targeting ring ticks */}
        <rect x="6" y="6" width="3" height="1" fill={guide} opacity={active ? 0.7 : 0.36} />
        <rect x="6" y="6" width="1" height="3" fill={guide} opacity={active ? 0.7 : 0.36} />
        <rect x="23" y="6" width="3" height="1" fill={guide} opacity={active ? 0.7 : 0.36} />
        <rect x="25" y="6" width="1" height="3" fill={guide} opacity={active ? 0.7 : 0.36} />
        <rect x="6" y="25" width="3" height="1" fill={guide} opacity={active ? 0.7 : 0.36} />
        <rect x="6" y="23" width="1" height="3" fill={guide} opacity={active ? 0.7 : 0.36} />
        <rect x="23" y="25" width="3" height="1" fill={guide} opacity={active ? 0.7 : 0.36} />
        <rect x="25" y="23" width="1" height="3" fill={guide} opacity={active ? 0.7 : 0.36} />

        {/* 4-Way pixel directional pips */}
        <rect x="15" y="4" width="2" height="1" fill={tick} opacity={active ? 0.95 : 0.65} />
        <rect x="14" y="5" width="4" height="1" fill={guide} opacity={active ? 0.85 : 0.5} />

        <rect x="14" y="26" width="4" height="1" fill={guide} opacity={active ? 0.85 : 0.5} />
        <rect x="15" y="27" width="2" height="1" fill={tick} opacity={active ? 0.95 : 0.65} />

        <rect x="4" y="15" width="1" height="2" fill={tick} opacity={active ? 0.95 : 0.65} />
        <rect x="5" y="14" width="1" height="4" fill={guide} opacity={active ? 0.85 : 0.5} />

        <rect x="27" y="15" width="1" height="2" fill={tick} opacity={active ? 0.95 : 0.65} />
        <rect x="26" y="14" width="1" height="4" fill={guide} opacity={active ? 0.85 : 0.5} />
      </svg>
    );
  }
);

PixelPunchJoystickHousing.displayName = 'PixelPunchJoystickHousing';
