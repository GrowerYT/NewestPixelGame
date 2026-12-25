import React, { useState } from 'react';
import {
  Check,
  Expand,
  Pencil,
  Play,
  Sprout,
  X,
  Zap,
} from 'lucide-react';
import { formatHudNumber } from '../../game/format.ts';
import {
  countActivePlowedPlots,
  formatPowerUnits,
  getFertilityLevelSpec,
  getHomeworldPowerSummary,
  getWorldSizeTierSpec,
} from '../../game/homeworld.ts';
import { sanitizeWorldName } from '../../game/offline/localVirtualServer.ts';
import { worldXpForNextLevel } from '../../game/rules.ts';
import type { WorldState } from '../../game/worldGen.ts';
import { AlteriaCrestEmblem, PixelCornerRivets } from '../ui/PixelUiTextures.tsx';
import { computeSafeProgressPct } from './hubLogic.ts';
import { HubVisualBannerButton } from './hubProfileBanners.tsx';

export interface HubWorldsPageProps {
  world: WorldState | null;
  playerName: string;
  readyAchievementsCount?: number;
  compactLandscape?: boolean;
  compactWidth?: boolean;
  onEnterWorld: (worldName: string) => void;
  onRenameWorld: (nextName: string) => Promise<{ ok: boolean; error?: string }>;
  onSelectMarketplace: () => void;
  onSelectProfile: () => void;
  onUiClick: () => void;
}

export const HubWorldsPage: React.FC<HubWorldsPageProps> = ({
  world,
  playerName: _playerName,
  readyAchievementsCount = 0,
  compactLandscape = false,
  compactWidth = false,
  onEnterWorld,
  onRenameWorld,
  onSelectMarketplace,
  onSelectProfile,
  onUiClick,
}) => {
  void _playerName;
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const selectorGrid = (
    <section
      aria-label="Menu Destinations"
      data-testid="hub-overview-selector-grid"
      className="grid grid-cols-2 gap-2.5 sm:gap-3 shrink-0"
    >
      <HubVisualBannerButton
        kind="marketplace"
        label="Market"
        testId="hub-grid-marketplace"
        ariaLabel="Open Market"
        compact={compactLandscape}
        onClick={() => {
          onUiClick();
          onSelectMarketplace();
        }}
      />
      <HubVisualBannerButton
        kind="profile"
        label="Profile"
        testId="hub-grid-profile"
        ariaLabel="Open Profile"
        badgeCount={readyAchievementsCount}
        compact={compactLandscape}
        onClick={() => {
          onUiClick();
          onSelectProfile();
        }}
      />
    </section>
  );

  if (!world) {
    return (
      <div className="flex-1 min-h-0 flex flex-col justify-center gap-3 p-4 max-w-2xl mx-auto w-full">
        <div className="rounded-[12px] border-2 border-[#38bdf8]/40 bg-gradient-to-b from-[#0b2447]/95 via-[#06162e]/98 to-[#030917]/98 px-5 py-4 text-center text-xs text-[#96b7d8] shadow-[0_8px_32px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.2)]">
          Loading world...
        </div>
        {selectorGrid}
      </div>
    );
  }

  const worldLevel = world.worldLevel ?? 1;
  const worldXp = world.worldXp ?? 0;
  const nextWorldXp = worldXpForNextLevel(worldLevel);
  const xpPct = computeSafeProgressPct(worldXp, nextWorldXp);
  const sizeTier = Math.max(1, world.sizeTier ?? 1);
  const sizeSpec = getWorldSizeTierSpec(sizeTier);
  const fertSpec = getFertilityLevelSpec(Math.max(1, world.fertilityLevel ?? 1));
  const plowedCount = countActivePlowedPlots(world);
  const powerSummary = getHomeworldPowerSummary(world);

  const startEditName = () => {
    onUiClick();
    setNameDraft(world.name);
    setNameError(null);
    setEditingName(true);
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeWorldName(nameDraft);
    if (clean.length < 3) {
      setNameError('3–20 characters.');
      return;
    }
    setBusy(true);
    setNameError(null);
    const res = await onRenameWorld(clean);
    setBusy(false);
    if (!res.ok) {
      setNameError(res.error ?? 'Rename failed.');
      return;
    }
    setEditingName(false);
  };

  return (
    <div
      data-testid="hub-world-page"
      className={`flex-1 min-h-0 flex flex-col justify-center max-w-3xl w-full mx-auto ${
        compactLandscape ? 'gap-2 p-2' : 'gap-3 p-3 sm:p-5'
      } overflow-y-auto no-scrollbar`}
    >
      {/* Compact Visual Homeworld Spotlight */}
      <section className="alteria-window relative overflow-hidden rounded-[14px] border-2 border-[#38bdf8]/50 bg-gradient-to-b from-[#0b2447]/95 via-[#06162e]/98 to-[#030917]/98 shadow-[0_8px_32px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.22)]">
        <PixelCornerRivets accent="cyan" />
        {/* Subtle Specular Glass Sheen Top Layer */}
        <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-[#7dd3fc]/60 to-transparent pointer-events-none" />
        <div className="absolute top-1 left-2 right-2 h-[22px] bg-gradient-to-b from-white/[0.05] to-transparent pointer-events-none rounded-t-[12px]" />

        <div
          className={`${
            compactLandscape ? 'p-2.5 gap-2.5' : 'p-3.5 sm:p-4 gap-3.5'
          } flex flex-col relative z-10`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-[10px] border-2 border-[#f5b942]/60 bg-gradient-to-b from-[#1e293b]/90 to-[#09152b]/95 flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_0_14px_rgba(245,185,66,0.25)]">
                <AlteriaCrestEmblem sizeClass="w-7 h-7 sm:w-8 sm:h-8" accent="gold" />
              </div>
              <div className="min-w-0 flex-1">
                {!editingName ? (
                  <div className="flex items-center gap-2 min-w-0">
                    <h2
                      data-testid="hub-world-name"
                      className="font-pixel text-base sm:text-xl text-[#f8fafc] tracking-wide truncate ui-text-shadow"
                    >
                      {world.name}
                    </h2>
                    <button
                      type="button"
                      data-testid="hub-world-rename-btn"
                      onClick={startEditName}
                      title="Rename World"
                      aria-label="Rename World"
                      className="p-1.5 rounded-[7px] border border-[#38bdf8]/50 bg-gradient-to-b from-[#0f2d57] to-[#071936] text-[#7dd3fc] hover:text-white hover:border-[#38bdf8] hover:shadow-[0_0_10px_rgba(56,189,248,0.4)] cursor-pointer shrink-0 transition-all"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSaveName} className="flex items-center gap-1.5 flex-wrap">
                    <input
                      type="text"
                      data-testid="hub-world-rename-input"
                      value={nameDraft}
                      onChange={(e) =>
                        setNameDraft(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))
                      }
                      maxLength={20}
                      className="hud-input px-2 py-1 text-xs font-mono-num font-bold uppercase w-36"
                      autoFocus
                    />
                    <button
                      type="submit"
                      data-testid="hub-world-rename-save"
                      disabled={busy}
                      className="p-1 rounded-[6px] border border-[#34d399]/70 bg-[#065f46] text-[#ecfdf5] cursor-pointer"
                      aria-label="Save World Name"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingName(false);
                        setNameError(null);
                      }}
                      className="p-1 rounded-[6px] border border-[#36628f]/60 bg-[#0a1d3a] text-[#96b7d8] cursor-pointer"
                      aria-label="Cancel Rename"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </form>
                )}
                {nameError && (
                  <p className="text-[10px] text-[#fca5a5] mt-0.5">{nameError}</p>
                )}

                {/* Polished WorldCore Level Progress Bar */}
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="font-pixel text-[11px] text-[#fde68a] font-bold shrink-0 tracking-wide">
                    Lv.{formatHudNumber(worldLevel)}
                  </span>
                  <div className="flex-1 max-w-[200px] h-2.5 rounded-[4px] bg-[#030712] border border-[#f5b942]/60 p-[1px] overflow-hidden shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]">
                    <div
                      className="h-full rounded-[2px] bg-gradient-to-r from-[#d97706] via-[#f59e0b] to-[#fde047] shadow-[0_0_8px_rgba(245,158,11,0.5)] transition-[width] duration-300"
                      style={{ width: `${Math.max(3, xpPct)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              data-testid="hub-enter-world-btn"
              onClick={() => {
                onUiClick();
                onEnterWorld(world.name);
              }}
              className="group hub-press-btn relative px-5 py-2.5 rounded-[9px] border-2 border-[#34d399] bg-gradient-to-b from-[#10b981] via-[#059669] to-[#044e36] text-[#ecfdf5] font-pixel text-xs sm:text-sm flex items-center gap-2 shrink-0 w-full sm:w-auto justify-center shadow-[0_0_16px_rgba(52,211,153,0.4),inset_0_1px_0_rgba(255,255,255,0.4)] hover:border-[#6ee7b7] hover:shadow-[0_0_24px_rgba(52,211,153,0.65),inset_0_1px_0_rgba(255,255,255,0.5)] hover:brightness-110 active:scale-[0.98] cursor-pointer transition-all"
            >
              <Play className="w-4 h-4 fill-current text-[#ecfdf5] group-hover:scale-115 transition-transform" />
              <span className="tracking-wider font-bold">PLAY</span>
            </button>
          </div>

          {/* Distinctive Outlined Polished Sanctuary Indicators */}
          <div
            className={`grid ${
              compactWidth ? 'grid-cols-2' : 'grid-cols-4'
            } gap-2 sm:gap-2.5`}
          >
            {/* 1. World Size */}
            <div
              title="World Dimensions"
              className="group rounded-[9px] border-2 border-[#38bdf8]/45 hover:border-[#38bdf8] bg-gradient-to-b from-[#0c264a]/95 via-[#071830]/98 to-[#040e20]/98 p-2 sm:p-2.5 flex items-center justify-between gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_12px_rgba(0,0,0,0.5)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_0_14px_rgba(56,189,248,0.3)] transition-all cursor-default select-none"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-[6px] border border-[#38bdf8]/50 bg-[#082245] flex items-center justify-center shrink-0">
                  <Expand className="w-3.5 h-3.5 text-[#38bdf8]" />
                </div>
                <span className="font-pixel text-[10px] text-[#96b7d8] uppercase tracking-wider truncate">
                  Size
                </span>
              </div>
              <span className="font-mono-num text-[11px] sm:text-xs font-bold text-[#ecf6ff] truncate tabular-nums">
                {sizeSpec.buildWidth}×{sizeSpec.buildHeight}
              </span>
            </div>

            {/* 2. Fertility Tier */}
            <div
              title="Fertility Harvest Yield Bonus"
              className="group rounded-[9px] border-2 border-[#38bdf8]/45 hover:border-[#38bdf8] bg-gradient-to-b from-[#0c264a]/95 via-[#071830]/98 to-[#040e20]/98 p-2 sm:p-2.5 flex items-center justify-between gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_12px_rgba(0,0,0,0.5)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_0_14px_rgba(56,189,248,0.3)] transition-all cursor-default select-none"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-[6px] border border-[#38bdf8]/50 bg-[#082245] flex items-center justify-center shrink-0">
                  <Sprout className="w-3.5 h-3.5 text-[#38bdf8]" />
                </div>
                <span className="font-pixel text-[10px] text-[#96b7d8] uppercase tracking-wider truncate">
                  Yield
                </span>
              </div>
              <span className="font-mono-num text-[11px] sm:text-xs font-bold text-[#7dd3fc] truncate tabular-nums">
                +{fertSpec.bonusHarvestYieldPct}%
              </span>
            </div>

            {/* 3. Active Plots */}
            <div
              title="Cultivated Plots Active"
              className="group rounded-[9px] border-2 border-[#34d399]/45 hover:border-[#34d399] bg-gradient-to-b from-[#082e22]/95 via-[#051c15]/98 to-[#03100c]/98 p-2 sm:p-2.5 flex items-center justify-between gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_12px_rgba(0,0,0,0.5)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_0_14px_rgba(52,211,153,0.3)] transition-all cursor-default select-none"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-[6px] border border-[#34d399]/50 bg-[#083526] flex items-center justify-center shrink-0">
                  <Sprout className="w-3.5 h-3.5 text-[#34d399]" />
                </div>
                <span className="font-pixel text-[10px] text-[#6ee7b7] uppercase tracking-wider truncate">
                  Plots
                </span>
              </div>
              <span className="font-mono-num text-[11px] sm:text-xs font-bold text-[#a7f3d0] truncate tabular-nums">
                {plowedCount}/{fertSpec.maxPlowedPlots}
              </span>
            </div>

            {/* 4. Power Allocation */}
            <div
              title="Power Grid Units Allocated"
              className="group rounded-[9px] border-2 border-[#f5b942]/45 hover:border-[#f5b942] bg-gradient-to-b from-[#2e1d08]/95 via-[#1a1104]/98 to-[#0f0902]/98 p-2 sm:p-2.5 flex items-center justify-between gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_12px_rgba(0,0,0,0.5)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_0_14px_rgba(245,185,66,0.3)] transition-all cursor-default select-none"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-[6px] border border-[#f5b942]/50 bg-[#3d260a] flex items-center justify-center shrink-0">
                  <Zap className="w-3.5 h-3.5 text-[#f5b942]" />
                </div>
                <span className="font-pixel text-[10px] text-[#fde68a] uppercase tracking-wider truncate">
                  Power
                </span>
              </div>
              <span className="font-mono-num text-[11px] sm:text-xs font-bold text-[#fef08a] truncate tabular-nums">
                {formatPowerUnits(powerSummary.allocatedMilliUnits)}/{formatPowerUnits(powerSummary.maxMilliUnits)}U
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2-Button Visual Pixel-Art Selector Grid: Marketplace & Profile */}
      {selectorGrid}
    </div>
  );
};
