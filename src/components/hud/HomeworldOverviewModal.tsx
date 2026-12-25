import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Droplets,
  Expand,
  Home,
  Lock,
  Sprout,
  Zap,
} from 'lucide-react';
import { HomeworldPondTab } from './HomeworldPondTab.tsx';
import { useGameActions } from '../../contexts/GameActionsContext.tsx';
import { getItemDef, ITEM_IDS } from '../../game/catalog.ts';
import type { GameConfig } from '../../game/config.ts';
import { formatHudNumber } from '../../game/format.ts';
import {
  ATM_POWER_MILLI_UNITS,
  countActivePlowedPlots,
  FERTILITY_LEVELS,
  formatPowerUnits,
  getEffectiveMatteragenPowerMilliUnits,
  getFertilityLevelSpec,
  getHomeworldPowerSummary,
  getPowerCapacitySpec,
  getProviderStatus,
  getWorldSizeTierSpec,
  POWER_CAPACITY_LEVELS,
  WORLD_SIZE_TIERS,
} from '../../game/homeworld.ts';
import { getItemIconUrl } from '../../game/pixelArt.ts';
import {
  VAULTBOX_UPGRADE_DIGIBITS_COST,
  VAULTBOX_UPGRADE_MIN_LEVEL,
  worldXpForNextLevel,
} from '../../game/rules.ts';
import type { UserRole } from '../../game/network.ts';
import type { WorldLockRecord, WorldState } from '../../game/worldGen.ts';
import { DigiBitsIcon } from '../DigiBitsIcon.tsx';
import { WindowCloseButton } from '../WindowCloseButton.tsx';

type OverviewTab = 'overview' | 'upgrades' | 'facilities' | 'pond';

export interface HomeworldOverviewModalProps {
  world: WorldState;
  worldLock: WorldLockRecord;
  coreTx: number;
  coreTy: number;
  playerId: string;
  role: UserRole;
  adminWorldEdit: boolean;
  worldXp: number;
  worldLevel: number;
  worldCoreTokens: number;
  worldHasFurnaceExpansion?: boolean;
  worldHasVaultboxExpansion: boolean;
  worldHasFishArchiveExpansion?: boolean;
  playerCount: number;
  alterbits: number;
  pixobytes: number;
  gameConfig: GameConfig;
  onStartWorldCoreVaultboxPlacement?: () => void;
  onStartWorldCoreFishArchivePlacement?: () => void;
  onInspectTileCoords: (tx: number, ty: number) => void;
  onClose: () => void;
}

const GLASS_CARD_CLASS = 'alteria-card-textured';

const GLASS_SUBTILE_CLASS = 'alteria-subcard-textured';

export const HomeworldOverviewModal: React.FC<HomeworldOverviewModalProps> = ({
  world,
  worldLock,
  coreTx,
  coreTy,
  playerId,
  role,
  adminWorldEdit,
  worldXp,
  worldLevel,
  worldCoreTokens,
  worldHasVaultboxExpansion,
  alterbits,
  gameConfig,
  onStartWorldCoreVaultboxPlacement,
  onInspectTileCoords,
  onClose,
}) => {
  const { dispatchTileAction } = useGameActions();
  const [tab, setTab] = useState<OverviewTab>('overview');

  const isOwner = worldLock.ownerId === playerId || !worldLock.ownerId;
  const canManage = isOwner || (role === 'admin' && adminWorldEdit);
  const nextWorldXp = worldXpForNextLevel(worldLevel, gameConfig?.datasets?.worldCoreXp);
  const worldXpPct = Math.min(100, Math.round((worldXp / Math.max(1, nextWorldXp)) * 100));

  const sizeTier = Math.max(1, Math.min(WORLD_SIZE_TIERS.length, world.sizeTier ?? 1));
  const curSizeSpec = getWorldSizeTierSpec(sizeTier);
  const nextSizeSpec = sizeTier < WORLD_SIZE_TIERS.length ? getWorldSizeTierSpec(sizeTier + 1) : null;
  const sizePct = Math.round((sizeTier / WORLD_SIZE_TIERS.length) * 100);

  const fertilityLevel = Math.max(1, Math.min(FERTILITY_LEVELS.length, world.fertilityLevel ?? 1));
  const curFertSpec = getFertilityLevelSpec(fertilityLevel);
  const nextFertSpec =
    fertilityLevel < FERTILITY_LEVELS.length ? getFertilityLevelSpec(fertilityLevel + 1) : null;
  const fertilityPct = Math.round((fertilityLevel / FERTILITY_LEVELS.length) * 100);

  const powerLevel = Math.max(
    1,
    Math.min(POWER_CAPACITY_LEVELS.length, world.powerCapacityLevel ?? 1)
  );
  const curPowerSpec = getPowerCapacitySpec(powerLevel);
  const nextPowerSpec =
    powerLevel < POWER_CAPACITY_LEVELS.length ? getPowerCapacitySpec(powerLevel + 1) : null;
  const powerTierPct = Math.round((powerLevel / POWER_CAPACITY_LEVELS.length) * 100);

  const powerSummary = useMemo(() => getHomeworldPowerSummary(world), [world]);
  const activePlowed = useMemo(() => countActivePlowedPlots(world), [world]);

  const powerPct =
    powerSummary.maxMilliUnits > 0
      ? Math.min(
          100,
          Math.round((powerSummary.allocatedMilliUnits / powerSummary.maxMilliUnits) * 100)
        )
      : 0;
  const plowedPct =
    curFertSpec.maxPlowedPlots > 0
      ? Math.min(100, Math.round((activePlowed / curFertSpec.maxPlowedPlots) * 100))
      : 0;

  const matteragens = useMemo(
    () => Object.values(world.matteragenEngines ?? {}).sort((a, b) => a.x - b.x || a.y - b.y),
    [world.matteragenEngines]
  );
  const atms = useMemo(
    () => Object.values(world.atmMachines ?? {}).sort((a, b) => a.x - b.x || a.y - b.y),
    [world.atmMachines]
  );

  const canUnlockVaultbox = isOwner && alterbits >= VAULTBOX_UPGRADE_DIGIBITS_COST;

  return (
    <div
      data-testid="homeworld-overview-modal"
      role="dialog"
      aria-modal="true"
      aria-label={`WorldCore Overview · ${world.name}`}
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
      }}
      className="fixed inset-0 z-40 pointer-events-auto flex flex-col bg-[#030a17]/88 text-[#ecf6ff] overflow-hidden"
    >
      {/* Subtle Ambient Corner Wash Without CSS Blur */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          backgroundImage:
            'radial-gradient(circle at 12% 10%, rgba(245,185,66,0.12), transparent 36%), radial-gradient(circle at 88% 88%, rgba(56,189,248,0.12), transparent 40%)',
        }}
      />

      {/* Top Command Header */}
      <header className="relative z-10 shrink-0 alteria-header-weave alteria-header-weave--gold !rounded-none">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="pixel-slot alteria-slot-active-gold w-10 h-10 flex items-center justify-center shrink-0">
              <img
                src={getItemIconUrl(ITEM_IDS.WORLD_CORE)}
                alt="Homeworld Core"
                className="w-7 h-7 pixelated object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="font-pixel text-xs sm:text-sm tracking-wide text-[#fef3c7] truncate">
                  {world.name}
                </h1>
                <span
                  data-testid="world-level-badge"
                  className="font-mono-num tabular-nums text-[11px] font-bold text-[#f5b942] shrink-0"
                >
                  LV.{formatHudNumber(worldLevel)}
                </span>
              </div>
              <p className="text-[11px] text-[#94b8db] truncate">
                {worldLock.ownerName} · {curSizeSpec.buildWidth}×{curSizeSpec.buildHeight} · T
                {sizeTier}/25
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            {/* Unboxed Numeric Treasury Readouts */}
            <div className="hidden xs:flex sm:flex items-center gap-3 font-mono-num tabular-nums text-xs font-bold">
              <div className="inline-flex items-center gap-1.5 text-[#fde68a]" title="Digibits">
                <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                <span>{formatHudNumber(alterbits)}</span>
              </div>
              <span aria-hidden="true" className="w-px h-3.5 bg-white/14" />
              <div
                data-testid="world-core-tokens"
                className="inline-flex items-center gap-1 text-[#7dd3fc]"
                title="Core Tokens"
              >
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#94b8db]">
                  CT
                </span>
                <span>{formatHudNumber(worldCoreTokens)}</span>
              </div>
            </div>

            <WindowCloseButton testId="inspect-close-btn" onClick={onClose} />
          </div>
        </div>

        {/* Navigation Strip */}
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-3 border-t border-white/[0.06]">
          <nav aria-label="WorldCore sections" className="flex items-center gap-1 sm:gap-2">
            {(
              [
                { id: 'overview', label: 'Overview', icon: Home },
                { id: 'upgrades', label: 'Upgrades', icon: Expand },
                { id: 'facilities', label: 'Facilities', icon: Building2 },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`homeworld-tab-${item.id}`}
                  onClick={() => setTab(item.id)}
                  className={`relative h-11 px-3 sm:px-4 inline-flex items-center gap-2 text-xs font-semibold tracking-wide cursor-pointer transition-colors duration-150 whitespace-nowrap ${
                    active
                      ? 'text-[#fef3c7]'
                      : 'text-[#8db0d4] hover:text-[#ecf6ff]'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      active ? 'text-[#f5b942]' : 'text-[#6c92ba]'
                    }`}
                  />
                  <span>{item.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-2 right-2 bottom-0 h-[2px] rounded-[2px] bg-gradient-to-r from-[#f5b942] via-[#fde68a] to-[#38bdf8]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Compact mobile currency readout */}
          <div className="flex sm:hidden items-center gap-2.5 font-mono-num tabular-nums text-[11px] font-bold">
            <span className="inline-flex items-center gap-1 text-[#fde68a]">
              <DigiBitsIcon className="w-3 h-3 shrink-0" />
              {formatHudNumber(alterbits)}
            </span>
            <span className="text-[#7dd3fc]">{formatHudNumber(worldCoreTokens)} CT</span>
          </div>
        </div>
      </header>

      {/* Main Scrollable Glass Content */}
      <main
        data-testid="world-view-panel"
        className="relative z-10 flex-1 min-h-0 overflow-y-auto"
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-6 flex flex-col gap-5">
          {tab === 'overview' && (
            <>
              {/* Primary Telemetry Row */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* World Progression */}
                <section className={`${GLASS_CARD_CLASS} p-4 flex flex-col gap-3`}>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#94b8db]">
                      World Progression
                    </span>
                    <span className="font-mono-num tabular-nums text-xs font-bold text-[#fde68a]">
                      LV.{formatHudNumber(worldLevel)}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-[4px] bg-[#040c1b]/85 border border-[#284a70]/60 overflow-hidden">
                    <div
                      className="h-full rounded-[3px] bg-gradient-to-r from-[#d97706] via-[#f5b942] to-[#fef08a] transition-[width] duration-200"
                      style={{ width: `${worldXpPct}%` }}
                    />
                  </div>
                  <div
                    data-testid="world-xp-readout"
                    className="flex items-center justify-between text-xs font-mono-num tabular-nums text-[#cbdcf0]"
                  >
                    <span className="text-[#8db0d4]">XP</span>
                    <span className="font-semibold">
                      {formatHudNumber(worldXp)} / {formatHudNumber(nextWorldXp)}
                    </span>
                  </div>
                </section>

                {/* Production Power */}
                <section className={`${GLASS_CARD_CLASS} p-4 flex flex-col gap-3`}>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#94b8db]">
                      Production Power
                    </span>
                    <span className="font-mono-num tabular-nums text-xs font-bold text-[#38bdf8]">
                      LV.{powerLevel}/25
                    </span>
                  </div>
                  <div className="h-2.5 rounded-[4px] bg-[#040c1b]/85 border border-[#284a70]/60 overflow-hidden">
                    <div
                      className="h-full rounded-[3px] bg-gradient-to-r from-[#0284c7] via-[#38bdf8] to-[#7dd3fc] transition-[width] duration-200"
                      style={{ width: `${powerPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono-num tabular-nums text-[#cbdcf0]">
                    <span className="text-[#8db0d4]">Load</span>
                    <span className="font-semibold">
                      {formatPowerUnits(powerSummary.allocatedMilliUnits)} /{' '}
                      {formatPowerUnits(powerSummary.maxMilliUnits)} U
                    </span>
                  </div>
                </section>

                {/* Realm Profile */}
                <section className={`${GLASS_CARD_CLASS} p-4 flex flex-col justify-between gap-2.5`}>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#94b8db]">
                      Homeworld Status
                    </span>
                    <span className="font-mono-num text-[11px] font-bold text-[#6ee7b7]">
                      SOLO
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className={`${GLASS_SUBTILE_CLASS} px-3 py-2`}>
                      <div className="text-[10px] uppercase tracking-wider text-[#8db0d4]">
                        Build Area
                      </div>
                      <div className="font-mono-num tabular-nums text-sm font-bold text-[#fde68a] mt-0.5">
                        {curSizeSpec.buildWidth}×{curSizeSpec.buildHeight}
                      </div>
                    </div>
                    <div className={`${GLASS_SUBTILE_CLASS} px-3 py-2`}>
                      <div className="text-[10px] uppercase tracking-wider text-[#8db0d4]">
                        Save
                      </div>
                      <div
                        data-testid="worldcore-access-status"
                        className="text-xs font-bold text-[#c4b5fd] mt-1 truncate"
                      >
                        Private Local
                      </div>
                    </div>
                  </div>
                </section>
              </div>

              {/* Graphical Core Tracks Overview */}
              <section className={`${GLASS_CARD_CLASS} p-4 sm:p-5 flex flex-col gap-4`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#94b8db]">
                    Core Systems
                  </span>
                  <button
                    type="button"
                    onClick={() => setTab('upgrades')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7dd3fc] hover:text-[#ecf6ff] cursor-pointer transition-colors"
                  >
                    <span>Manage Upgrades</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <button
                    type="button"
                    onClick={() => setTab('upgrades')}
                    className={`${GLASS_SUBTILE_CLASS} p-3.5 text-left hover:border-[#f5b942]/45 transition-colors cursor-pointer flex flex-col gap-2`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#fde68a]">
                        <Expand className="w-3.5 h-3.5 shrink-0" />
                        World Size
                      </span>
                      <span className="font-mono-num tabular-nums text-[11px] font-bold text-[#cbdcf0]">
                        T{sizeTier}/25
                      </span>
                    </div>
                    <div className="h-1.5 rounded-[3px] bg-[#040c1b]/85 border border-[#284a70]/50 overflow-hidden">
                      <div
                        className="h-full rounded-[2px] bg-[#f5b942]"
                        style={{ width: `${sizePct}%` }}
                      />
                    </div>
                    <div className="font-mono-num tabular-nums text-[11px] text-[#8db0d4]">
                      {curSizeSpec.buildWidth}×{curSizeSpec.buildHeight} buildable
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab('upgrades')}
                    className={`${GLASS_SUBTILE_CLASS} p-3.5 text-left hover:border-[#34d399]/55 transition-colors cursor-pointer flex flex-col gap-2`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6ee7b7]">
                        <Sprout className="w-3.5 h-3.5 shrink-0" />
                        Farmability
                      </span>
                      <span className="font-mono-num tabular-nums text-[11px] font-bold text-[#cbdcf0]">
                        LV.{fertilityLevel}/25
                      </span>
                    </div>
                    <div className="h-1.5 rounded-[3px] bg-[#040c1b]/85 border border-[#284a70]/50 overflow-hidden">
                      <div
                        className="h-full rounded-[2px] bg-[#34d399]"
                        style={{ width: `${fertilityPct}%` }}
                      />
                    </div>
                    <div className="font-mono-num tabular-nums text-[11px] text-[#8db0d4]">
                      {activePlowed}/{curFertSpec.maxPlowedPlots} plots · +
                      {curFertSpec.bonusHarvestYieldPct}% yield
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab('facilities')}
                    className={`${GLASS_SUBTILE_CLASS} p-3.5 text-left hover:border-[#38bdf8]/55 transition-colors cursor-pointer flex flex-col gap-2`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7dd3fc]">
                        <Zap className="w-3.5 h-3.5 shrink-0" />
                        Power Grid
                      </span>
                      <span className="font-mono-num tabular-nums text-[11px] font-bold text-[#cbdcf0]">
                        {matteragens.length + atms.length} units
                      </span>
                    </div>
                    <div className="h-1.5 rounded-[3px] bg-[#040c1b]/85 border border-[#284a70]/50 overflow-hidden">
                      <div
                        className="h-full rounded-[2px] bg-[#38bdf8]"
                        style={{ width: `${powerTierPct}%` }}
                      />
                    </div>
                    <div className="font-mono-num tabular-nums text-[11px] text-[#8db0d4]">
                      {formatPowerUnits(powerSummary.availableMilliUnits)} U free
                    </div>
                  </button>
                </div>
              </section>

              {/* WorldCore Level-Gated Structural Expansions (Lv.7 Vaultbox) */}
              {worldLevel >= VAULTBOX_UPGRADE_MIN_LEVEL && (
                <section className={`${GLASS_CARD_CLASS} p-4 sm:p-5 flex flex-col gap-3`}>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#fde68a]">
                      <Lock className="w-3.5 h-3.5" />
                      Homeworld Expansions
                    </span>
                    <span className="font-mono-num text-[11px] text-[#8db0d4]">
                      Core LV.{VAULTBOX_UPGRADE_MIN_LEVEL}+
                    </span>
                  </div>
                  {!worldHasVaultboxExpansion ? (
                    <button
                      type="button"
                      data-testid="worldcore-vaultbox-upgrade-btn"
                      disabled={!canUnlockVaultbox}
                      onClick={() => {
                        onStartWorldCoreVaultboxPlacement?.();
                        onClose();
                      }}
                      className="min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-[#d97706]/85 to-[#f5b942]/90 hover:from-[#f59e0b] hover:to-[#fde68a] border border-[#fde68a]/50 text-[#0b1220] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                    >
                      <span>
                        Unlock Vaultbox ({formatHudNumber(VAULTBOX_UPGRADE_DIGIBITS_COST)}
                      </span>
                      <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>)</span>
                    </button>
                  ) : (
                    <div className="text-xs font-medium text-[#6ee7b7]">
                      All WorldCore structural expansions unlocked.
                    </div>
                  )}
                </section>
              )}
            </>
          )}

          {tab === 'upgrades' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* TRACK 1: WORLD SIZE EXPANSION */}
              <section
                data-testid="homeworld-track-world-size"
                className={`${GLASS_CARD_CLASS} p-4 sm:p-5 flex flex-col justify-between gap-4`}
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#f5b942]/12 border border-[#f5b942]/35 flex items-center justify-center shrink-0">
                        <Expand className="w-4 h-4 text-[#f5b942]" />
                      </div>
                      <div>
                        <h2 className="text-xs font-bold uppercase tracking-wider text-[#fde68a]">
                          World Size
                        </h2>
                        <div className="text-[11px] text-[#8db0d4]">Outward expansion</div>
                      </div>
                    </div>
                    <span className="font-mono-num tabular-nums text-xs font-bold text-[#fde68a] shrink-0">
                      T{sizeTier}/25
                    </span>
                  </div>

                  <div className="h-2 rounded-[4px] bg-[#040c1b]/85 border border-[#284a70]/60 overflow-hidden">
                    <div
                      className="h-full rounded-[3px] bg-gradient-to-r from-[#d97706] to-[#fde68a] transition-[width] duration-200"
                      style={{ width: `${sizePct}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className={`${GLASS_SUBTILE_CLASS} px-3 py-2`}>
                      <div className="text-[10px] uppercase tracking-wider text-[#8db0d4]">
                        Current
                      </div>
                      <div className="font-mono-num tabular-nums font-bold text-[#ecf6ff] mt-0.5">
                        {curSizeSpec.buildWidth}×{curSizeSpec.buildHeight}
                      </div>
                    </div>
                    <div className={`${GLASS_SUBTILE_CLASS} px-3 py-2`}>
                      <div className="text-[10px] uppercase tracking-wider text-[#8db0d4]">
                        Next
                      </div>
                      <div className="font-mono-num tabular-nums font-bold text-[#6ee7b7] mt-0.5">
                        {nextSizeSpec
                          ? `${nextSizeSpec.buildWidth}×${nextSizeSpec.buildHeight}`
                          : 'MAX'}
                      </div>
                    </div>
                  </div>
                </div>

                {nextSizeSpec ? (
                  <button
                    type="button"
                    data-testid="homeworld-upgrade-world-size-btn"
                    disabled={
                      !canManage ||
                      alterbits < curSizeSpec.upgradeDigibits ||
                      worldCoreTokens < curSizeSpec.upgradeCoreTokens
                    }
                    onClick={() =>
                      dispatchTileAction('homeworld_upgrade', coreTx, coreTy, {
                        track: 'world_size',
                      })
                    }
                    className="pixel-btn pixel-btn-gold min-h-[44px] w-full px-3 text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-35 disabled:cursor-not-allowed"
                  >
                    <span>Expand T{nextSizeSpec.tier}</span>
                    <span>·</span>
                    <span className="font-mono-num tabular-nums">
                      {formatHudNumber(curSizeSpec.upgradeDigibits)}
                    </span>
                    <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-mono-num tabular-nums">
                      · {formatHudNumber(curSizeSpec.upgradeCoreTokens)} CT
                    </span>
                  </button>
                ) : (
                  <div className="min-h-[44px] rounded-[9px] bg-[#09182e]/80 border border-[#f5b942]/35 flex items-center justify-center font-mono-num text-[11px] font-bold text-[#fde68a]">
                    MAX SIZE REACHED (80×60)
                  </div>
                )}
              </section>

              {/* TRACK 2: LAND FARMABILITY */}
              <section
                data-testid="homeworld-track-farmability"
                className={`${GLASS_CARD_CLASS} p-4 sm:p-5 flex flex-col justify-between gap-4`}
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-[9px] bg-[#34d399]/12 border border-[#34d399]/40 flex items-center justify-center shrink-0">
                        <Sprout className="w-4 h-4 text-[#34d399]" />
                      </div>
                      <div>
                        <h2 className="text-xs font-bold uppercase tracking-wider text-[#6ee7b7]">
                          Farmability
                        </h2>
                        <div className="text-[11px] text-[#8db0d4]">Plots &amp; yield bonus</div>
                      </div>
                    </div>
                    <span className="font-mono-num tabular-nums text-xs font-bold text-[#6ee7b7] shrink-0">
                      LV.{fertilityLevel}/25
                    </span>
                  </div>

                  <div className="h-2 rounded-[4px] bg-[#040c1b]/85 border border-[#284a70]/60 overflow-hidden">
                    <div
                      className="h-full rounded-[3px] bg-gradient-to-r from-[#059669] to-[#6ee7b7] transition-[width] duration-200"
                      style={{ width: `${fertilityPct}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className={`${GLASS_SUBTILE_CLASS} px-3 py-2`}>
                      <div className="text-[10px] uppercase tracking-wider text-[#8db0d4]">
                        Plots
                      </div>
                      <div className="font-mono-num tabular-nums font-bold text-[#ecf6ff] mt-0.5">
                        {activePlowed}/{curFertSpec.maxPlowedPlots}
                        {nextFertSpec ? ` → ${nextFertSpec.maxPlowedPlots}` : ''}
                      </div>
                    </div>
                    <div className={`${GLASS_SUBTILE_CLASS} px-3 py-2`}>
                      <div className="text-[10px] uppercase tracking-wider text-[#8db0d4]">
                        Bonus Yield
                      </div>
                      <div className="font-mono-num tabular-nums font-bold text-[#6ee7b7] mt-0.5">
                        +{curFertSpec.bonusHarvestYieldPct}%
                        {nextFertSpec ? ` → +${nextFertSpec.bonusHarvestYieldPct}%` : ''}
                      </div>
                    </div>
                  </div>
                </div>

                {nextFertSpec ? (
                  <button
                    type="button"
                    data-testid="homeworld-upgrade-fertility-btn"
                    disabled={
                      !canManage ||
                      alterbits < curFertSpec.upgradeDigibits ||
                      worldCoreTokens < curFertSpec.upgradeCoreTokens
                    }
                    onClick={() =>
                      dispatchTileAction('homeworld_upgrade', coreTx, coreTy, {
                        track: 'fertility',
                      })
                    }
                    className="pixel-btn pixel-btn-emerald min-h-[44px] w-full px-3 text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-35 disabled:cursor-not-allowed"
                  >
                    <span>Upgrade LV.{nextFertSpec.level}</span>
                    <span>·</span>
                    <span className="font-mono-num tabular-nums">
                      {formatHudNumber(curFertSpec.upgradeDigibits)}
                    </span>
                    <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-mono-num tabular-nums">
                      · {formatHudNumber(curFertSpec.upgradeCoreTokens)} CT
                    </span>
                  </button>
                ) : (
                  <div className="min-h-[44px] rounded-[9px] bg-[#09182e]/80 border border-[#34d399]/35 flex items-center justify-center font-mono-num text-[11px] font-bold text-[#6ee7b7]">
                    MAX FERTILITY REACHED (LV.25)
                  </div>
                )}
              </section>

              {/* TRACK 3: PRODUCTION POWER CAPACITY */}
              <section
                data-testid="homeworld-track-power"
                className={`${GLASS_CARD_CLASS} p-4 sm:p-5 flex flex-col justify-between gap-4`}
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-[9px] bg-[#38bdf8]/12 border border-[#38bdf8]/40 flex items-center justify-center shrink-0">
                        <Zap className="w-4 h-4 text-[#38bdf8]" />
                      </div>
                      <div>
                        <h2 className="text-xs font-bold uppercase tracking-wider text-[#7dd3fc]">
                          Power Capacity
                        </h2>
                        <div className="text-[11px] text-[#8db0d4]">Providers &amp; ATMs</div>
                      </div>
                    </div>
                    <span className="font-mono-num tabular-nums text-xs font-bold text-[#7dd3fc] shrink-0">
                      LV.{powerLevel}/25
                    </span>
                  </div>

                  <div className="h-2 rounded-[4px] bg-[#040c1b]/85 border border-[#284a70]/60 overflow-hidden">
                    <div
                      className="h-full rounded-[3px] bg-gradient-to-r from-[#0284c7] to-[#7dd3fc] transition-[width] duration-200"
                      style={{ width: `${powerPct}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className={`${GLASS_SUBTILE_CLASS} px-3 py-2`}>
                      <div className="text-[10px] uppercase tracking-wider text-[#8db0d4]">
                        In Use
                      </div>
                      <div className="font-mono-num tabular-nums font-bold text-[#ecf6ff] mt-0.5">
                        {formatPowerUnits(powerSummary.allocatedMilliUnits)} /{' '}
                        {formatPowerUnits(curPowerSpec.maxPowerMilliUnits)} U
                      </div>
                    </div>
                    <div className={`${GLASS_SUBTILE_CLASS} px-3 py-2`}>
                      <div className="text-[10px] uppercase tracking-wider text-[#8db0d4]">
                        Available
                      </div>
                      <div className="font-mono-num tabular-nums font-bold text-[#6ee7b7] mt-0.5">
                        {formatPowerUnits(powerSummary.availableMilliUnits)} U
                      </div>
                    </div>
                  </div>
                </div>

                {nextPowerSpec ? (
                  <button
                    type="button"
                    data-testid="homeworld-upgrade-power-btn"
                    disabled={
                      !canManage ||
                      alterbits < curPowerSpec.upgradeDigibits ||
                      worldCoreTokens < curPowerSpec.upgradeCoreTokens
                    }
                    onClick={() =>
                      dispatchTileAction('homeworld_upgrade', coreTx, coreTy, {
                        track: 'power_capacity',
                      })
                    }
                    className="pixel-btn pixel-btn-primary min-h-[44px] w-full px-3 text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-35 disabled:cursor-not-allowed"
                  >
                    <span>
                      {formatPowerUnits(nextPowerSpec.maxPowerMilliUnits)} U (LV.
                      {nextPowerSpec.level})
                    </span>
                    <span>·</span>
                    <span className="font-mono-num tabular-nums">
                      {formatHudNumber(curPowerSpec.upgradeDigibits)}
                    </span>
                    <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-mono-num tabular-nums">
                      · {formatHudNumber(curPowerSpec.upgradeCoreTokens)} CT
                    </span>
                  </button>
                ) : (
                  <div className="min-h-[44px] rounded-[9px] bg-[#09182e]/80 border border-[#38bdf8]/35 flex items-center justify-center font-mono-num text-[11px] font-bold text-[#7dd3fc]">
                    MAX POWER REACHED (LV.25)
                  </div>
                )}
              </section>
            </div>
          )}

          {tab === 'facilities' && (
            <div className="flex flex-col gap-4">
              {/* Compact Metrics Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className={`${GLASS_CARD_CLASS} px-4 py-3 flex items-center justify-between`}>
                  <span className="text-[11px] uppercase tracking-wider text-[#8db0d4]">
                    Power Load
                  </span>
                  <span className="font-mono-num tabular-nums text-xs font-bold text-[#7dd3fc]">
                    {formatPowerUnits(powerSummary.allocatedMilliUnits)} /{' '}
                    {formatPowerUnits(powerSummary.maxMilliUnits)} U
                  </span>
                </div>
                <div className={`${GLASS_CARD_CLASS} px-4 py-3 flex items-center justify-between`}>
                  <span className="text-[11px] uppercase tracking-wider text-[#8db0d4]">
                    Plowed Plots
                  </span>
                  <div className="flex items-center gap-2">
                    <div className="w-12 h-1.5 rounded-[3px] bg-[#040c1b]/85 border border-[#284a70]/50 overflow-hidden">
                      <div
                        className="h-full rounded-[2px] bg-[#34d399]"
                        style={{ width: `${plowedPct}%` }}
                      />
                    </div>
                    <span className="font-mono-num tabular-nums text-xs font-bold text-[#6ee7b7]">
                      {activePlowed}/{curFertSpec.maxPlowedPlots}
                    </span>
                  </div>
                </div>
                <div className={`${GLASS_CARD_CLASS} px-4 py-3 flex items-center justify-between`}>
                  <span className="text-[11px] uppercase tracking-wider text-[#8db0d4]">
                    World Core
                  </span>
                  <span className="font-mono-num tabular-nums text-xs font-bold text-[#fde68a]">
                    T{sizeTier} · LV.{formatHudNumber(worldLevel)}
                  </span>
                </div>
              </div>

              {/* Dual Facility Panels */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Placed Matteragen Engines */}
                <section className={`${GLASS_CARD_CLASS} p-4 flex flex-col gap-3`}>
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[#5eead4]">
                      Matteragen Engines ({matteragens.length})
                    </h2>
                    <span className="text-[11px] text-[#8db0d4]">Improvable Providers</span>
                  </div>
                  {matteragens.length === 0 ? (
                    <div className={`${GLASS_SUBTILE_CLASS} px-4 py-6 text-center text-xs text-[#8db0d4]`}>
                      No Matteragen Engines placed yet.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {matteragens.map((eng) => {
                        const status = getProviderStatus(eng);
                        const drawMu = getEffectiveMatteragenPowerMilliUnits(
                          eng.typeId,
                          eng.energeticEfficiencyLevel ?? 1
                        );
                        const name = getItemDef(eng.typeId)?.name ?? 'Matteragen';
                        return (
                          <div
                            key={eng.instanceId ?? `${eng.x},${eng.y}`}
                            className={`${GLASS_SUBTILE_CLASS} px-3 py-2.5 flex items-center justify-between gap-2.5`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <img
                                src={getItemIconUrl(eng.typeId)}
                                alt={name}
                                className="w-8 h-8 pixelated shrink-0"
                                referrerPolicy="no-referrer"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[#ecf6ff] truncate">
                                  {name}{' '}
                                  <span className="font-mono-num text-[10px] text-[#8db0d4]">
                                    ({eng.x}, {eng.y})
                                  </span>
                                </div>
                                <div className="text-[10px] font-mono-num tabular-nums text-[#8db0d4] mt-0.5">
                                  {formatPowerUnits(drawMu)} U · C{eng.cycleEfficiencyLevel ?? 1} · E
                                  {eng.energeticEfficiencyLevel ?? 1} · Y
                                  {eng.resourcefulYieldLevel ?? 1}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2.5 shrink-0">
                              <span
                                className={`font-mono-num text-[10px] font-bold uppercase tracking-wider ${
                                  status === 'ready'
                                    ? 'text-[#6ee7b7]'
                                    : status === 'active'
                                      ? 'text-[#7dd3fc]'
                                      : 'text-[#94a3b8]'
                                }`}
                              >
                                {status}
                              </span>
                              <button
                                type="button"
                                onClick={() => onInspectTileCoords(eng.x, eng.y)}
                                className="min-h-[34px] px-3 rounded-lg bg-[#38bdf8]/15 hover:bg-[#38bdf8]/28 border border-[#38bdf8]/40 text-[#e0f2fe] text-[11px] font-semibold cursor-pointer transition-colors"
                              >
                                Manage
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Placed ATM Machines */}
                <section className={`${GLASS_CARD_CLASS} p-4 flex flex-col gap-3`}>
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[#fde68a]">
                      ATM Machines ({atms.length})
                    </h2>
                    <span className="font-mono-num text-[11px] text-[#8db0d4]">
                      {formatPowerUnits(ATM_POWER_MILLI_UNITS)} U each
                    </span>
                  </div>
                  {atms.length === 0 ? (
                    <div className={`${GLASS_SUBTILE_CLASS} px-4 py-6 text-center text-xs text-[#8db0d4]`}>
                      No ATM Machines placed yet.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {atms.map((atm) => {
                        const status = getProviderStatus(atm);
                        return (
                          <div
                            key={`${atm.x},${atm.y}`}
                            className={`${GLASS_SUBTILE_CLASS} px-3 py-2.5 flex items-center justify-between gap-2.5`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <img
                                src={getItemIconUrl(ITEM_IDS.ATM_MACHINE)}
                                alt="ATM Machine"
                                className="w-8 h-8 pixelated shrink-0"
                                referrerPolicy="no-referrer"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[#ecf6ff] truncate">
                                  ATM Machine{' '}
                                  <span className="font-mono-num text-[10px] text-[#8db0d4]">
                                    ({atm.x}, {atm.y})
                                  </span>
                                </div>
                                <div className="text-[10px] font-mono-num tabular-nums text-[#8db0d4] mt-0.5">
                                  Draw: {formatPowerUnits(ATM_POWER_MILLI_UNITS)} U active
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2.5 shrink-0">
                              <span
                                className={`font-mono-num text-[10px] font-bold uppercase tracking-wider ${
                                  status === 'ready'
                                    ? 'text-[#6ee7b7]'
                                    : status === 'active'
                                      ? 'text-[#7dd3fc]'
                                      : 'text-[#fca5a5]'
                                }`}
                              >
                                {status}
                              </span>
                              <button
                                type="button"
                                onClick={() => onInspectTileCoords(atm.x, atm.y)}
                                className="min-h-[34px] px-3 rounded-lg bg-[#38bdf8]/15 hover:bg-[#38bdf8]/28 border border-[#38bdf8]/40 text-[#e0f2fe] text-[11px] font-semibold cursor-pointer transition-colors"
                              >
                                Inspect
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {tab === 'pond' && (
            <HomeworldPondTab
              world={world}
              coreTx={coreTx}
              coreTy={coreTy}
              onInspectTileCoords={onInspectTileCoords}
            />
          )}
        </div>
      </main>
    </div>
  );
};
