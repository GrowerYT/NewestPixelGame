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
        testId="hub-grid-marketplace"
        ariaLabel="Open Marketplace"
        compact={compactLandscape}
        onClick={() => {
          onUiClick();
          onSelectMarketplace();
        }}
      />
      <HubVisualBannerButton
        kind="profile"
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
        <div className="rounded-[12px] bg-[#061128]/85 px-5 py-4 text-center text-xs text-[#96b7d8]">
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
      <section className="alteria-window relative overflow-hidden">
        <PixelCornerRivets accent="cyan" />
        <div
          className={`${
            compactLandscape ? 'p-2.5 gap-2' : 'p-3.5 sm:p-4 gap-3'
          } flex flex-col`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="alteria-subcard-textured w-11 h-11 sm:w-12 sm:h-12 flex items-center justify-center shrink-0">
                <AlteriaCrestEmblem sizeClass="w-7 h-7 sm:w-8 sm:h-8" accent="gold" />
              </div>
              <div className="min-w-0 flex-1">
                {!editingName ? (
                  <div className="flex items-center gap-1.5 min-w-0">
                    <h2
                      data-testid="hub-world-name"
                      className="font-pixel text-base sm:text-lg text-[#f8fafc] truncate"
                    >
                      {world.name}
                    </h2>
                    <button
                      type="button"
                      data-testid="hub-world-rename-btn"
                      onClick={startEditName}
                      title="Rename World"
                      aria-label="Rename World"
                      className="p-1 rounded-[6px] border border-[#36628f]/45 bg-[#081a36]/80 text-[#7dd3fc] hover:border-[#38bdf8] cursor-pointer shrink-0"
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

                {/* Minimal WorldCore Level Progress Strip */}
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="font-pixel text-[10px] text-[#fde68a] shrink-0">
                    Lv.{formatHudNumber(worldLevel)}
                  </span>
                  <div className="flex-1 max-w-[180px] h-2 rounded-[3px] bg-[#040914] border border-[#f5b942]/40 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#d97706] via-[#f59e0b] to-[#fde047] transition-[width] duration-300"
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
              className="hub-press-btn pixel-btn pixel-btn-emerald !px-4 !py-2 !text-xs font-pixel flex items-center gap-1.5 shrink-0 w-full sm:w-auto justify-center"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Play</span>
            </button>
          </div>

          {/* Ultra-Compact Icon-First Sanctuary Indicators */}
          <div
            className={`grid ${
              compactWidth ? 'grid-cols-2' : 'grid-cols-4'
            } gap-1.5`}
          >
            <div
              title="World Size"
              className="rounded-[8px] bg-[#06142a]/85 px-2.5 py-1.5 flex items-center justify-between gap-1.5"
            >
              <Expand className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
              <span className="font-mono-num text-[11px] font-bold text-[#ecf6ff] truncate">
                {sizeSpec.buildWidth}×{sizeSpec.buildHeight}
              </span>
            </div>

            <div
              title="Fertility Tier"
              className="rounded-[8px] bg-[#06142a]/85 px-2.5 py-1.5 flex items-center justify-between gap-1.5"
            >
              <Sprout className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
              <span className="font-mono-num text-[11px] font-bold text-[#7dd3fc] truncate">
                +{fertSpec.bonusHarvestYieldPct}%
              </span>
            </div>

            <div
              title="Active Plots"
              className="rounded-[8px] bg-[#06142a]/85 px-2.5 py-1.5 flex items-center justify-between gap-1.5"
            >
              <Sprout className="w-3.5 h-3.5 text-[#34d399] shrink-0" />
              <span className="font-mono-num text-[11px] font-bold text-[#6ee7b7] truncate">
                {plowedCount}/{fertSpec.maxPlowedPlots}
              </span>
            </div>

            <div
              title="Power Allocation"
              className="rounded-[8px] bg-[#06142a]/85 px-2.5 py-1.5 flex items-center justify-between gap-1.5"
            >
              <Zap className="w-3.5 h-3.5 text-[#f5b942] shrink-0" />
              <span className="font-mono-num text-[11px] font-bold text-[#fde68a] truncate">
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
