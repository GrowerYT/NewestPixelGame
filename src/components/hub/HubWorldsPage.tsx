import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  Droplets,
  Expand,
  Globe,
  Pencil,
  Play,
  RotateCcw,
  Sprout,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { formatHudNumber } from '../../game/format.ts';
import {
  countActivePlowedPlots,
  formatLitersFromMl,
  formatPowerUnits,
  getFertilityLevelSpec,
  getHomeworldPowerSummary,
  getReservoirCapacitySpec,
  getWorldSizeTierSpec,
  syncReservoirState,
} from '../../game/homeworld.ts';
import type { BackupPreviewSummary } from '../../game/offline/localVirtualServer.ts';
import { sanitizeWorldName } from '../../game/offline/localVirtualServer.ts';
import { worldXpForNextLevel } from '../../game/rules.ts';
import type { WorldState } from '../../game/worldGen.ts';
import { computeSafeProgressPct } from './hubLogic.ts';

export interface HubWorldsPageProps {
  world: WorldState | null;
  playerName: string;
  compactLandscape?: boolean;
  compactWidth?: boolean;
  onEnterWorld: (worldName: string) => void;
  onRenameWorld: (nextName: string) => Promise<{ ok: boolean; error?: string }>;
  onResetWorld: () => Promise<{ ok: boolean; error?: string }>;
  onExportBackup: () => Promise<void>;
  onPreviewBackup: (
    jsonText: string
  ) => { ok: true; summary: BackupPreviewSummary } | { ok: false; error: string };
  onImportBackup: (jsonText: string) => Promise<{ ok: boolean; message: string }>;
  onUiClick: () => void;
}

export const HubWorldsPage: React.FC<HubWorldsPageProps> = ({
  world,
  playerName,
  compactLandscape = false,
  compactWidth = false,
  onEnterWorld,
  onRenameWorld,
  onResetWorld,
  onExportBackup,
  onPreviewBackup,
  onImportBackup,
  onUiClick,
}) => {
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pendingBackupJson, setPendingBackupJson] = useState<string | null>(null);
  const [pendingPreview, setPendingPreview] = useState<BackupPreviewSummary | null>(null);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!world) {
    return (
      <div className="flex-1 min-h-0 flex items-center justify-center p-6">
        <div className="rounded-[12px] border border-[#36628f]/50 bg-[#061128]/90 px-6 py-5 text-center text-sm text-[#96b7d8]">
          Loading your world sanctuary...
        </div>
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
  const reservoir = world.reservoir ? syncReservoirState(world.reservoir, Date.now()) : null;
  const resCapSpec = reservoir ? getReservoirCapacitySpec(reservoir.capacityLevel) : null;
  const generatorCount =
    Object.keys(world.matteragenEngines ?? {}).length +
    Object.keys(world.atmMachines ?? {}).length;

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
      setNameError('World Name must be 3–20 characters.');
      return;
    }
    setBusy(true);
    setNameError(null);
    const res = await onRenameWorld(clean);
    setBusy(false);
    if (!res.ok) {
      setNameError(res.error ?? 'Could not rename world.');
      return;
    }
    setEditingName(false);
  };

  const handleReset = async () => {
    if (!confirmReset) {
      onUiClick();
      setConfirmReset(true);
      return;
    }
    setBusy(true);
    onUiClick();
    await onResetWorld();
    setBusy(false);
    setConfirmReset(false);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBackupError(null);
    setBackupNotice(null);
    try {
      const text = await file.text();
      const preview = onPreviewBackup(text);
      if (!preview.ok) {
        setBackupError(preview.error);
        setPendingBackupJson(null);
        setPendingPreview(null);
        return;
      }
      setPendingBackupJson(text);
      setPendingPreview(preview.summary);
    } catch {
      setBackupError('Failed to read backup file.');
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingBackupJson) return;
    setBusy(true);
    setBackupError(null);
    onUiClick();
    const res = await onImportBackup(pendingBackupJson);
    setBusy(false);
    if (!res.ok) {
      setBackupError(res.message);
      return;
    }
    setPendingBackupJson(null);
    setPendingPreview(null);
    setBackupNotice(res.message);
  };

  return (
    <div
      data-testid="hub-world-page"
      className={`flex-1 min-h-0 flex flex-col ${
        compactLandscape ? 'gap-2 p-2' : 'gap-3 p-2.5 sm:p-4'
      } overflow-y-auto no-scrollbar`}
    >
      {/* Spotlight Homeworld Card */}
      <section className="rounded-[14px] border border-[#38bdf8]/50 bg-gradient-to-br from-[#0a1f3e]/95 via-[#06132b]/95 to-[#071832]/95 shadow-[0_14px_38px_rgba(2,6,23,0.72)] overflow-hidden">
        <div
          className={`${
            compactLandscape ? 'p-3 gap-2.5' : 'p-4 sm:p-5 gap-4'
          } flex flex-col`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-[12px] bg-[#0b2747] border border-[#38bdf8]/65 flex items-center justify-center shadow-[0_0_24px_rgba(56,189,248,0.22)] shrink-0">
                <Globe className="w-6 h-6 sm:w-7 sm:h-7 text-[#7dd3fc]" />
              </div>
              <div className="min-w-0 flex-1">
                {!editingName ? (
                  <div className="flex items-center gap-2 min-w-0">
                    <h2
                      data-testid="hub-world-name"
                      className="font-pixel text-base sm:text-xl text-[#f8fafc] truncate"
                    >
                      {world.name}
                    </h2>
                    <button
                      type="button"
                      data-testid="hub-world-rename-btn"
                      onClick={startEditName}
                      title="Rename World"
                      aria-label="Rename World"
                      className="p-1.5 rounded-[7px] border border-[#36628f]/55 bg-[#081a36] text-[#7dd3fc] hover:border-[#38bdf8] cursor-pointer shrink-0"
                    >
                      <Pencil className="w-3.5 h-3.5" />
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
                      className="hud-input px-2.5 py-1 text-xs sm:text-sm font-mono-num font-bold uppercase w-44"
                      autoFocus
                    />
                    <button
                      type="submit"
                      data-testid="hub-world-rename-save"
                      disabled={busy}
                      className="p-1.5 rounded-[7px] border border-[#34d399]/70 bg-[#065f46] text-[#ecfdf5] cursor-pointer"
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
                      className="p-1.5 rounded-[7px] border border-[#36628f]/60 bg-[#0a1d3a] text-[#96b7d8] cursor-pointer"
                      aria-label="Cancel Rename"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </form>
                )}
                {nameError && (
                  <p className="text-[11px] text-[#fca5a5] mt-1">{nameError}</p>
                )}
                <p className="text-[11px] sm:text-xs text-[#96b7d8] mt-0.5 truncate">
                  Personal Sanctuary · Owner: <strong className="text-[#ecf6ff]">{playerName}</strong>
                </p>
              </div>
            </div>

            <button
              type="button"
              data-testid="hub-enter-world-btn"
              onClick={() => {
                onUiClick();
                onEnterWorld(world.name);
              }}
              className="hub-press-btn pixel-btn pixel-btn-emerald !px-5 !py-2.5 !text-xs sm:!text-sm font-pixel flex items-center gap-2 shrink-0 w-full sm:w-auto justify-center"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Enter World</span>
            </button>
          </div>

          {/* WorldCore XP Bar */}
          <div className="rounded-[10px] border border-[#f5b942]/45 bg-[#121629]/85 p-3 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-pixel text-[11px] text-[#fde68a]">
                WorldCore Lv.{formatHudNumber(worldLevel)}
              </span>
              <span className="font-mono-num tabular-nums text-[11px] text-[#fef3c7]">
                {formatHudNumber(worldXp)} / {formatHudNumber(nextWorldXp)} XP ·{' '}
                <strong className="text-[#7dd3fc]">
                  {formatHudNumber(world.coreTokens ?? 0)} CT
                </strong>
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#040914] border border-[#2c537e]/60 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#f59e0b] to-[#fde047] transition-[width] duration-300"
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>

          {/* Key Sanctuary Metrics */}
          <div
            className={`grid ${
              compactWidth ? 'grid-cols-2' : 'grid-cols-4'
            } gap-2`}
          >
            <div className="rounded-[10px] border border-[#36628f]/45 bg-[#061128]/90 p-2.5 flex flex-col gap-1">
              <div className="flex items-center gap-1.5 text-[10.5px] text-[#96b7d8]">
                <Expand className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
                <span>Size Tier</span>
              </div>
              <div className="font-mono-num text-xs sm:text-sm font-bold text-[#ecf6ff]">
                T{sizeTier} · {sizeSpec.buildWidth}×{sizeSpec.buildHeight}
              </div>
            </div>

            <div className="rounded-[10px] border border-[#36628f]/45 bg-[#061128]/90 p-2.5 flex flex-col gap-1">
              <div className="flex items-center gap-1.5 text-[10.5px] text-[#96b7d8]">
                <Droplets className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
                <span>Reservoir</span>
              </div>
              <div className="font-mono-num text-xs sm:text-sm font-bold text-[#7dd3fc]">
                {reservoir && resCapSpec
                  ? `${formatLitersFromMl(reservoir.storedMl)}/${formatLitersFromMl(resCapSpec.maxMl)} L`
                  : 'Ready'}
              </div>
            </div>

            <div className="rounded-[10px] border border-[#36628f]/45 bg-[#061128]/90 p-2.5 flex flex-col gap-1">
              <div className="flex items-center gap-1.5 text-[10.5px] text-[#96b7d8]">
                <Sprout className="w-3.5 h-3.5 text-[#34d399] shrink-0" />
                <span>Crop Plots</span>
              </div>
              <div className="font-mono-num text-xs sm:text-sm font-bold text-[#6ee7b7]">
                {plowedCount} / {fertSpec.maxPlowedPlots}
              </div>
            </div>

            <div className="rounded-[10px] border border-[#36628f]/45 bg-[#061128]/90 p-2.5 flex flex-col gap-1">
              <div className="flex items-center gap-1.5 text-[10.5px] text-[#96b7d8]">
                <Zap className="w-3.5 h-3.5 text-[#f5b942] shrink-0" />
                <span>Generators</span>
              </div>
              <div className="font-mono-num text-xs sm:text-sm font-bold text-[#fde68a]">
                {generatorCount} · {formatPowerUnits(powerSummary.allocatedMilliUnits)}/
                {formatPowerUnits(powerSummary.maxMilliUnits)} U
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* World Management Actions: Backup / Restore / Reset World */}
      <section className="rounded-[12px] border border-[#36628f]/45 bg-[#061128]/88 p-3.5 sm:p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-pixel text-xs text-[#ecf6ff]">World Management</h3>
            <p className="text-[11px] text-[#96b7d8]">
              Export or restore your local save file, or rebuild your sanctuary layout fresh.
            </p>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            data-testid="hub-world-export-btn"
            disabled={busy}
            onClick={async () => {
              onUiClick();
              setBackupError(null);
              setBackupNotice(null);
              await onExportBackup();
              setBackupNotice('Exported solo backup JSON.');
            }}
            className="hub-press-btn alteria-utility-btn min-h-[42px] px-3 py-2 text-xs flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4 text-[#7dd3fc]" />
            <span>Export Backup</span>
          </button>

          <button
            type="button"
            data-testid="hub-world-import-btn"
            disabled={busy}
            onClick={() => {
              onUiClick();
              fileInputRef.current?.click();
            }}
            className="hub-press-btn alteria-utility-btn min-h-[42px] px-3 py-2 text-xs flex items-center justify-center gap-2"
          >
            <Upload className="w-4 h-4 text-[#6ee7b7]" />
            <span>Import Backup</span>
          </button>

          <button
            type="button"
            data-testid="hub-world-reset-btn"
            disabled={busy}
            onClick={handleReset}
            className={`hub-press-btn min-h-[42px] px-3 py-2 rounded-[9px] border text-xs font-pixel flex items-center justify-center gap-2 cursor-pointer ${
              confirmReset
                ? 'bg-[#7f1d1d] border-[#f87171] text-[#fef2f2]'
                : 'bg-[#1c1020]/90 border-[#f87171]/50 text-[#fca5a5] hover:border-[#f87171]'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{confirmReset ? 'Confirm Reset World' : 'Reset World'}</span>
          </button>
        </div>

        {confirmReset && (
          <div className="rounded-[9px] border border-[#f87171]/55 bg-[#3b0b12]/75 px-3 py-2 flex items-center justify-between gap-2 text-[11px] text-[#fecaca]">
            <span>
              Resets your world layout only. Your explorer profile, currencies, wardrobe, and inventory stay safe.
            </span>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="alteria-utility-btn px-2.5 py-1 text-[10px] shrink-0"
            >
              Cancel
            </button>
          </div>
        )}

        {pendingPreview && (
          <div className="rounded-[10px] border border-[#38bdf8]/60 bg-[#081b38]/92 p-3 flex flex-col gap-2">
            <div className="text-[11px] font-pixel text-[#7dd3fc]">
              CONFIRM BACKUP RESTORE
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono-num text-[#96b7d8]">
              <span>
                Explorer: <strong className="text-[#ecf6ff]">{pendingPreview.explorerName}</strong>
              </span>
              <span>
                World: <strong className="text-[#fde68a]">{pendingPreview.worldName}</strong>
              </span>
              <span>
                Level: <strong className="text-[#6ee7b7]">Lv.{pendingPreview.level}</strong>
              </span>
              <span>
                Core: <strong className="text-[#7dd3fc]">Lv.{pendingPreview.worldLevel}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="hub-world-restore-confirm-btn"
                onClick={handleConfirmRestore}
                disabled={busy}
                className="hub-press-btn pixel-btn pixel-btn-primary flex-1 !py-1.5 !text-[11px]"
              >
                Restore Backup
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingBackupJson(null);
                  setPendingPreview(null);
                }}
                className="hub-press-btn alteria-utility-btn px-3 py-1.5 text-[11px]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {backupNotice && (
          <div className="rounded-[8px] border border-[#34d399]/55 bg-[#052e16]/75 px-3 py-1.5 text-[11px] text-[#a7f3d0]">
            {backupNotice}
          </div>
        )}
        {backupError && (
          <div className="rounded-[8px] border border-[#f87171]/60 bg-[#3b0b12]/75 px-3 py-1.5 text-[11px] text-[#fecaca]">
            {backupError}
          </div>
        )}
      </section>
    </div>
  );
};
