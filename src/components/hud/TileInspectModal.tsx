import React, { lazy, Suspense, useEffect, useState } from 'react';
import { useGameActions } from '../../contexts/GameActionsContext.tsx';
import { ITEM_IDS } from '../../game/catalog.ts';
import type { GameConfig } from '../../game/config.ts';
import type { TileInspectInfo } from '../../game/engine.ts';
import { formatHudNumber } from '../../game/format.ts';
import { formatPowerUnits, getHomeworldPowerSummary, getProviderStatus } from '../../game/homeworld.ts';
import type { InventorySlot, UserRole } from '../../game/network.ts';
import { isOpeningFrameTickLocked, openingFrameTick } from '../../game/openingFrameTick.ts';
import { TACKLE_BOX_POWER_MILLI_UNITS } from '../../game/pondCatalog.ts';
import {
  VAULTBOX_UPGRADE_DIGIBITS_COST,
  VAULTBOX_UPGRADE_MIN_LEVEL,
  worldXpForNextLevel,
} from '../../game/rules.ts';
import type { WorldState } from '../../game/worldGen.ts';
import { DigiBitsIcon } from '../DigiBitsIcon.tsx';
import { WindowCloseButton } from '../WindowCloseButton.tsx';
import { AquariumTankModal } from './AquariumTankModal.tsx';
import { BioInfuserModal } from './BioInfuserModal.tsx';
import { FishingStationModal } from './FishingStationModal.tsx';
import { DisplayBlockModal } from './DisplayBlockModal.tsx';
import { HomeworldOverviewModal } from './HomeworldOverviewModal.tsx';
import { HudLazyFallback } from './HudLazyFallback.tsx';
import { MannequinModal } from './MannequinModal.tsx';
import { ProviderManagementModal } from './ProviderManagementModal.tsx';
import { ScenicModulatorModal } from './ScenicModulatorModal.tsx';

const AtmPanel = lazy(() =>
  import('../MachinePanels.tsx').then((m) => ({ default: m.AtmPanel }))
);
const VaultboxPanel = lazy(() =>
  import('../MachinePanels.tsx').then((m) => ({ default: m.VaultboxPanel }))
);

if (import.meta.env.DEV) {
  void import('../MachinePanels.tsx');
}

export interface TileInspectModalProps {
  inspectInfo: TileInspectInfo | null;
  playerId: string;
  role: UserRole;
  adminWorldEdit: boolean;
  worldName: string;
  worldOwnerId: string | null;
  worldXp: number;
  worldLevel: number;
  worldCoreTokens: number;
  worldHasVaultboxExpansion: boolean;
  playerCount: number;
  coords: { tx: number; ty: number };
  alterbits: number;
  pixobytes: number;
  nowMs: number;
  gameConfig: GameConfig;
  inventory: InventorySlot[];
  onDismissInspect: () => void;
  currentWorld?: WorldState | null;
  onStartWorldCoreVaultboxPlacement?: () => void;
  onInspectTileCoords?: (tx: number, ty: number) => void;
  onStartMatteragenRelocatePick?: (tx: number, ty: number) => void;
}

export const TileInspectModal: React.FC<TileInspectModalProps> = ({
  inspectInfo,
  playerId,
  role,
  adminWorldEdit,
  worldName,
  worldOwnerId,
  worldXp,
  worldLevel,
  worldCoreTokens,
  worldHasVaultboxExpansion,
  playerCount,
  coords,
  alterbits,
  pixobytes,
  nowMs,
  gameConfig,
  inventory,
  onDismissInspect,
  currentWorld = null,
  onStartWorldCoreVaultboxPlacement,
  onInspectTileCoords,
  onStartMatteragenRelocatePick,
}) => {
  const { dispatchTileAction } = useGameActions();

  const [signDraft, setSignDraft] = useState('');
  const [doorTargetX, setDoorTargetX] = useState<number>(25);
  const [doorTargetY, setDoorTargetY] = useState<number>(27);
  const [doorLabel, setDoorLabel] = useState<string>('');

  useEffect(() => {
    if (inspectInfo?.signText !== undefined && inspectInfo?.signText !== null) {
      setSignDraft(inspectInfo.signText);
    }
    if (inspectInfo?.doorLink) {
      setDoorTargetX(inspectInfo.doorLink.targetX);
      setDoorTargetY(inspectInfo.doorLink.targetY);
      setDoorLabel(inspectInfo.doorLink.label ?? '');
    } else if (inspectInfo?.isDoor) {
      setDoorTargetX(coords.tx);
      setDoorTargetY(coords.ty);
      setDoorLabel('');
    }
  }, [inspectInfo, coords.tx, coords.ty]);

  if (!inspectInfo) return null;

  if (inspectInfo.fgId === ITEM_IDS.BIO_INFUSER && currentWorld) {
    return (
      <BioInfuserModal
        world={currentWorld}
        tx={inspectInfo.tx}
        ty={inspectInfo.ty}
        inventory={inventory}
        onClose={onDismissInspect}
      />
    );
  }

  if (inspectInfo.fgId === ITEM_IDS.FISHING_STATION && currentWorld) {
    return (
      <FishingStationModal
        tx={inspectInfo.tx}
        ty={inspectInfo.ty}
        inventory={inventory}
        alterbits={alterbits ?? 0}
        onClose={onDismissInspect}
      />
    );
  }

  if (inspectInfo.fgId === ITEM_IDS.AQUARIUM_TANK && currentWorld) {
    const tank = currentWorld.aquariumTanks?.[`${inspectInfo.tx},${inspectInfo.ty}`] ?? null;
    return (
      <AquariumTankModal
        tx={inspectInfo.tx}
        ty={inspectInfo.ty}
        tank={tank}
        inventory={inventory}
        onClose={onDismissInspect}
      />
    );
  }

  if (inspectInfo.fgId === ITEM_IDS.TACKLE_BOX && currentWorld) {
    const tb = currentWorld.tackleBoxes?.[`${inspectInfo.tx},${inspectInfo.ty}`] ?? null;
    const status = getProviderStatus(tb);
    const hasCatalyst = inventory.some((s) => s.itemId === ITEM_IDS.BIO_CATALYST && s.qty > 0);
    const powerSummary = getHomeworldPowerSummary(currentWorld);
    const canActivate =
      status === 'idle' && powerSummary.availableMilliUnits >= TACKLE_BOX_POWER_MILLI_UNITS;
    const interval = tb?.intervalMs || 60 * 60 * 1000;
    const startedAt = tb?.cycleStartedAtMs || tb?.lastHarvestMs || tb?.placedAtMs || nowMs;
    const remainingMin = Math.max(0, Math.ceil((interval - (nowMs - startedAt)) / 60000));
    const alreadyOverclocked = Boolean(tb && tb.overclockedCycleStartedAtMs === tb.cycleStartedAtMs);

    return (
      <div
        data-testid="tackle-box-modal"
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#030a17]/75 p-4"
      >
        <div className="w-full max-w-sm rounded-2xl border border-rose-400/35 bg-[#12101e]/95 p-4 text-sky-50 shadow-2xl">
          <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
            <div>
              <h2 className="text-sm font-bold text-white">Tackle Box</h2>
              <p className="text-[11px] text-sky-200/70">
                Walk-through Bait Provider · {formatPowerUnits(TACKLE_BOX_POWER_MILLI_UNITS)} U
              </p>
            </div>
            <WindowCloseButton onClick={onDismissInspect} />
          </div>

          <div className="rounded-xl border border-white/10 bg-slate-900/65 p-3 text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-sky-200/75">Status</span>
              <span className="font-bold uppercase text-sky-200">{status}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sky-200/75">Cycle Yield</span>
              <span className="font-semibold text-amber-200">1–2 Weighted Baits</span>
            </div>
            {status === 'active' && (
              <div className="flex justify-between">
                <span className="text-sky-200/75">Remaining</span>
                <span className="font-mono font-bold text-emerald-300">{remainingMin}m</span>
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-col gap-2">
            {status === 'idle' && (
              <button
                type="button"
                disabled={!canActivate}
                onClick={() =>
                  dispatchTileAction('tackle_box_activate', inspectInfo.tx, inspectInfo.ty, {})
                }
                className="w-full rounded-xl border border-emerald-400/45 bg-emerald-500/20 py-2 text-xs font-bold text-emerald-100 hover:bg-emerald-500/35 disabled:opacity-40"
              >
                {canActivate ? 'Activate Cycle (1.25 U)' : 'Insufficient Power (1.25 U)'}
              </button>
            )}
            {status === 'active' && (
              <button
                type="button"
                disabled={!hasCatalyst || alreadyOverclocked}
                onClick={() =>
                  dispatchTileAction('overclock_provider', inspectInfo.tx, inspectInfo.ty, {})
                }
                className="w-full rounded-xl border border-teal-400/45 bg-teal-500/20 py-2 text-xs font-bold text-teal-100 hover:bg-teal-500/35 disabled:opacity-40"
              >
                {alreadyOverclocked
                  ? 'Overclocked This Cycle'
                  : hasCatalyst
                    ? 'Overclock (-20% Time · 1 Bio-Crystal)'
                    : 'Need 1 Bio-Crystal'}
              </button>
            )}
            {status === 'ready' && (
              <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 py-2 text-center text-xs font-bold text-emerald-200">
                Punch this Tackle Box to collect your Baits!
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const isAdminBypass = role === 'admin' && adminWorldEdit;

  if (inspectInfo.isWorldCore && currentWorld) {
    const lockRecord = inspectInfo.worldLock ?? {
      x: inspectInfo.tx,
      y: inspectInfo.ty,
      lockItemId: inspectInfo.fgId,
      ownerId: worldOwnerId ?? playerId,
      ownerName: currentWorld.worldLock?.ownerName ?? 'Owner',
      editors: [],
      editorNames: {},
      guests: [],
      guestNames: {},
      publicAccess: false,
    };
    return (
      <HomeworldOverviewModal
        world={currentWorld}
        worldLock={lockRecord}
        coreTx={inspectInfo.tx}
        coreTy={inspectInfo.ty}
        playerId={playerId}
        role={role}
        adminWorldEdit={adminWorldEdit}
        worldXp={worldXp}
        worldLevel={worldLevel}
        worldCoreTokens={worldCoreTokens}
        worldHasVaultboxExpansion={worldHasVaultboxExpansion}
        playerCount={playerCount}
        alterbits={alterbits}
        pixobytes={pixobytes}
        gameConfig={gameConfig}
        onStartWorldCoreVaultboxPlacement={onStartWorldCoreVaultboxPlacement}
        onInspectTileCoords={(tx, ty) => onInspectTileCoords?.(tx, ty)}
        onClose={onDismissInspect}
      />
    );
  }

  if (inspectInfo.matteragenEngine) {
    const canManageGen = Boolean(isAdminBypass || worldOwnerId === playerId || !worldOwnerId);
    const liveEng =
      currentWorld?.matteragenEngines?.[`${inspectInfo.tx},${inspectInfo.ty}`] ??
      inspectInfo.matteragenEngine;
    return (
      <ProviderManagementModal
        engine={liveEng}
        world={currentWorld}
        tx={inspectInfo.tx}
        ty={inspectInfo.ty}
        nowMs={nowMs}
        canManage={canManageGen}
        alterbits={alterbits}
        worldCoreTokens={worldCoreTokens}
        onStartRelocatePick={(sx, sy) => onStartMatteragenRelocatePick?.(sx, sy)}
        onClose={onDismissInspect}
      />
    );
  }

  const isMannequinPanel = Boolean(inspectInfo.mannequin);

  return (
    <div
      key={`${inspectInfo.tx},${inspectInfo.ty},${inspectInfo.fgId}`}
      data-testid="tile-inspect-window"
      className={`pointer-events-auto pixel-box hud-window-enter p-2.5 ${
        isMannequinPanel ? 'w-[420px] max-w-[95vw]' : 'w-80 max-w-[92vw]'
      } max-h-[calc(100dvh-12rem)] overflow-y-auto text-xs text-[#ecf6ff] flex flex-col gap-2`}
    >
      <div className="pixel-box-header -mx-2.5 -mt-2.5 px-2.5 py-1.5 flex items-center justify-between gap-2 shrink-0">
        <span className="ui-pixel-heading text-[11px] text-[#ecf6ff] truncate">
          {isMannequinPanel
            ? `Wearable Mannequin (${inspectInfo.tx}, ${inspectInfo.ty})`
            : `${inspectInfo.fgName} (${inspectInfo.tx}, ${inspectInfo.ty})`}
        </span>
        <WindowCloseButton
          size="sm"
          testId="inspect-close-btn"
          ariaLabel="Close Inspector"
          onClick={() => {
            if (isOpeningFrameTickLocked()) return;
            openingFrameTick();
            onDismissInspect();
          }}
        />
      </div>

      {/* Player-World Background Door Data Editor */}
      {inspectInfo.isDoor && inspectInfo.canEditDoor && (
        <div
          data-testid="gateway-door-panel"
          className="border-t border-[#2c537e]/60 pt-2 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-pixel text-[10px] text-[#38bdf8]">DOOR DATA</span>
            <span className="text-[10px] font-mono-num text-[#fde68a] font-bold">
              {inspectInfo.doorLink
                ? `(${inspectInfo.doorLink.targetX}, ${inspectInfo.doorLink.targetY})`
                : 'Unlinked'}
            </span>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              dispatchTileAction('configure_door', inspectInfo.tx, inspectInfo.ty, {
                targetX: doorTargetX,
                targetY: doorTargetY,
                label: doorLabel.trim() || undefined,
              });
            }}
            className="hud-subpanel p-2 flex flex-col gap-1.5"
          >
            <div className="grid grid-cols-2 gap-1.5">
              <label className="flex flex-col gap-0.5 text-[10px] text-[#96b7d8] font-semibold">
                <span>Target X</span>
                <input
                  type="number"
                  min={0}
                  max={99}
                  value={doorTargetX}
                  onChange={(e) => setDoorTargetX(Number(e.target.value))}
                  className="hud-input px-2 py-1 text-xs font-mono-num"
                />
              </label>
              <label className="flex flex-col gap-0.5 text-[10px] text-[#96b7d8] font-semibold">
                <span>Target Y</span>
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={doorTargetY}
                  onChange={(e) => setDoorTargetY(Number(e.target.value))}
                  className="hud-input px-2 py-1 text-xs font-mono-num"
                />
              </label>
            </div>
            <input
              type="text"
              maxLength={32}
              value={doorLabel}
              onChange={(e) => setDoorLabel(e.target.value)}
              placeholder="Label (optional)"
              className="hud-input px-2 py-1 text-xs"
            />
            <button
              type="submit"
              data-testid="save-gateway-door-btn"
              className="pixel-btn pixel-btn-primary w-full !py-1 !text-[10px]"
            >
              Save Link
            </button>
          </form>
        </div>
      )}

      {/* WorldCore: Solo Streamlined View */}
      {inspectInfo.isWorldCore && inspectInfo.worldLock && (() => {
        const nextWorldXp = worldXpForNextLevel(worldLevel, gameConfig?.datasets?.worldCoreXp);
        const worldXpPct = Math.min(100, Math.round((worldXp / Math.max(1, nextWorldXp)) * 100));
        const isOwner = inspectInfo.worldLock.ownerId === playerId || !inspectInfo.worldLock.ownerId;
        const canUnlockVaultbox = isOwner && alterbits >= VAULTBOX_UPGRADE_DIGIBITS_COST;
        return (
          <div
            data-testid="world-view-panel"
            className="border-t border-[#2c537e]/60 pt-2 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-pixel text-[11px] text-[#fde68a]">WORLDCORE</h3>
              <span
                data-testid="world-level-badge"
                className="px-1.5 py-0.5 rounded-[6px] bg-[#3b2506]/80 border border-[#f5b942]/60 text-[10px] font-mono-num font-bold text-[#fde68a]"
              >
                WORLD LVL {formatHudNumber(worldLevel)}
              </span>
            </div>

            <div className="hud-subpanel p-2 flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-[#5eead4]">World XP</span>
                <span
                  data-testid="world-xp-readout"
                  className="font-mono-num font-bold text-[#fde68a]"
                >
                  {formatHudNumber(worldXp)} / {formatHudNumber(nextWorldXp)}
                </span>
              </div>
              <div className="h-2 rounded-[6px] bg-[#060d1b] border border-[#2c537e] overflow-hidden">
                <div
                  className="h-full rounded-[4px] bg-[#f5b942] transition-[width] duration-200"
                  style={{ width: `${worldXpPct}%` }}
                />
              </div>
            </div>

            <div
              data-testid="world-core-tokens-card"
              className="rounded-[8px] bg-[#0a2540]/85 border border-[#38bdf8]/50 px-2 py-1.5 flex items-center justify-between gap-2"
            >
              <span className="font-pixel text-[10px] text-[#ecf6ff]">Core Tokens</span>
              <span
                data-testid="world-core-tokens"
                className="px-2 py-0.5 rounded-[6px] bg-[#060d1b] border border-[#38bdf8]/60 font-mono-num text-xs font-bold text-[#7dd3fc]"
              >
                {formatHudNumber(worldCoreTokens)}
              </span>
            </div>

            <div className="pixel-slot px-2 py-1.5 text-[11px] text-[#96b7d8] flex items-center justify-between gap-2">
              <span className="truncate">
                Owner: <strong className="text-[#ecf6ff]">{inspectInfo.worldLock.ownerName}</strong>
              </span>
              <span className="px-1.5 py-0.5 rounded-[5px] border text-[9px] font-bold shrink-0 bg-[#171236]/85 border-[#a78bfa]/65 text-[#ddd6fe]">
                Solo World
              </span>
            </div>

            {worldLevel >= VAULTBOX_UPGRADE_MIN_LEVEL && !worldHasVaultboxExpansion && (
              <button
                type="button"
                data-testid="worldcore-vaultbox-upgrade-btn"
                disabled={!canUnlockVaultbox}
                onClick={() => {
                  onStartWorldCoreVaultboxPlacement?.();
                  onDismissInspect();
                }}
                className="pixel-btn pixel-btn-gold w-full disabled:opacity-45 !py-1.5 !text-[10px] gap-1"
              >
                <span>
                  WorldCore Expansion: Vaultbox ({formatHudNumber(VAULTBOX_UPGRADE_DIGIBITS_COST)}
                </span>
                <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                <span>)</span>
              </button>
            )}
          </div>
        );
      })()}

      {/* Signboard Editor */}
      {inspectInfo.signText !== undefined &&
        inspectInfo.signText !== null &&
        inspectInfo.canEditSign !== false && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              dispatchTileAction('sign', inspectInfo.tx, inspectInfo.ty, { text: signDraft });
            }}
            className="border-t border-[#2c537e]/60 pt-2 flex flex-col gap-1.5"
          >
            <span className="text-[11px] font-bold text-[#fde68a]">Signboard Message</span>
            <div className="flex gap-1.5">
              <input
                type="text"
                maxLength={80}
                value={signDraft}
                onChange={(e) => setSignDraft(e.target.value)}
                placeholder="Write message on sign..."
                className="hud-input flex-1 px-2 py-1 text-xs"
              />
              <button
                type="submit"
                className="pixel-btn pixel-btn-emerald !px-2.5 !py-1 !text-[10px]"
              >
                Save
              </button>
            </div>
          </form>
        )}

      {/* ATM Machine Panel */}
      {inspectInfo.atmMachine && (
        <Suspense fallback={<HudLazyFallback label="Loading ATM..." />}>
          <AtmPanel
            atm={
              currentWorld?.atmMachines?.[`${inspectInfo.tx},${inspectInfo.ty}`] ??
              inspectInfo.atmMachine
            }
            nowMs={nowMs}
            canManage={Boolean(isAdminBypass || worldOwnerId === playerId || !worldOwnerId)}
            powerSummary={currentWorld ? getHomeworldPowerSummary(currentWorld) : null}
            onToggleActive={(active) =>
              dispatchTileAction('toggle_generator', inspectInfo.tx, inspectInfo.ty, {
                generatorKind: 'atm',
                active,
              })
            }
          />
        </Suspense>
      )}

      {/* Vaultbox Player Storage Panel */}
      {inspectInfo.vaultbox && (
        <Suspense fallback={<HudLazyFallback label="Loading Vaultbox..." />}>
          <VaultboxPanel
            vaultbox={inspectInfo.vaultbox}
            worldOwnerId={worldOwnerId ?? inspectInfo.worldLock?.ownerId ?? null}
            playerId={playerId}
            isAdminBypass={isAdminBypass}
            inventory={inventory}
            onDeposit={(itemId, qty, slotIndex, invIndex, rodInstanceId, fishInstanceId) =>
              dispatchTileAction('vaultbox', inspectInfo.tx, inspectInfo.ty, {
                action: 'deposit',
                itemId,
                qty,
                slotIndex,
                invIndex,
                rodInstanceId,
                fishInstanceId,
              })
            }
            onWithdraw={(slotIndex, qty) =>
              dispatchTileAction('vaultbox', inspectInfo.tx, inspectInfo.ty, {
                action: 'withdraw',
                slotIndex,
                qty,
              })
            }
          />
        </Suspense>
      )}

      {/* Scenic Modulator Panel */}
      {inspectInfo.isScenicModulator && (
        <ScenicModulatorModal
          currentTheme={inspectInfo.sceneryTheme ?? 'baseline'}
          inventory={inventory}
          preselectedOrbItemId={inspectInfo.preselectedOrbItemId}
          onApplyOrb={(orbItemId) =>
            dispatchTileAction('shifter_orb', inspectInfo.tx, inspectInfo.ty, {
              orbItemId,
            })
          }
        />
      )}

      {/* Display Block Panel */}
      {inspectInfo.displayBlock && (
        <DisplayBlockModal
          displayBlock={inspectInfo.displayBlock}
          worldOwnerId={worldOwnerId ?? inspectInfo.worldLock?.ownerId ?? null}
          playerId={playerId}
          isAdminBypass={isAdminBypass}
          inventory={inventory}
          onStore={(opts) =>
            dispatchTileAction('display_block', inspectInfo.tx, inspectInfo.ty, {
              action: 'store',
              ...opts,
            })
          }
          onWithdraw={() =>
            dispatchTileAction('display_block', inspectInfo.tx, inspectInfo.ty, {
              action: 'withdraw',
            })
          }
        />
      )}

      {/* Mannequin Panel */}
      {inspectInfo.mannequin && (
        <MannequinModal
          mannequin={inspectInfo.mannequin}
          worldOwnerId={worldOwnerId ?? inspectInfo.worldLock?.ownerId ?? null}
          playerId={playerId}
          isAdminBypass={isAdminBypass}
          inventory={inventory}
          onConfigure={(opts) =>
            dispatchTileAction('mannequin', inspectInfo.tx, inspectInfo.ty, {
              ...opts,
            })
          }
          onClose={onDismissInspect}
        />
      )}
    </div>
  );
};
