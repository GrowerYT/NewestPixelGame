import React, { useRef, useState } from 'react';
import { CheckCircle2, Globe, Sparkles, Upload, User } from 'lucide-react';
import { soundEngine } from '../game/audio.ts';
import type { BackupPreviewSummary } from '../game/offline/localVirtualServer.ts';
import {
  sanitizeExplorerName,
  sanitizeWorldName,
} from '../game/offline/localVirtualServer.ts';
import { APP_NAME, APP_VERSION } from '../game/version.ts';
import { PlayExploreBackdrop } from './PlayExploreBackdrop.tsx';
import {
  AlteriaCrestEmblem,
  PixelCornerRivets,
  PixelFrameDivider,
} from './ui/PixelUiTextures.tsx';

export interface TitleScreenProps {
  onCreateWorld: (explorerName: string, worldName: string) => Promise<void>;
  onPreviewBackup: (
    jsonText: string
  ) => { ok: true; summary: BackupPreviewSummary } | { ok: false; error: string };
  onImportBackup: (jsonText: string) => Promise<{ ok: boolean; message: string }>;
  errorMessage: string | null;
  submitting: boolean;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onCreateWorld,
  onPreviewBackup,
  onImportBackup,
  errorMessage,
  submitting,
}) => {
  const [explorerName, setExplorerName] = useState('');
  const [worldName, setWorldName] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [pendingBackupJson, setPendingBackupJson] = useState<string | null>(null);
  const [pendingPreview, setPendingPreview] = useState<BackupPreviewSummary | null>(null);
  const [restoreMessage, setRestoreMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const cleanExplorer = sanitizeExplorerName(explorerName);
  const cleanWorld = sanitizeWorldName(worldName);
  const canCreate = cleanExplorer.length >= 3 && cleanWorld.length >= 3 && !submitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setRestoreMessage(null);
    if (cleanExplorer.length < 3) {
      setLocalError('Explorer Name must be 3–16 characters.');
      return;
    }
    if (cleanWorld.length < 3) {
      setLocalError('World Name must be 3–20 letters, numbers, _ or -.');
      return;
    }
    soundEngine.uiClick();
    await onCreateWorld(cleanExplorer, cleanWorld);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLocalError(null);
    setRestoreMessage(null);
    try {
      const text = await file.text();
      const preview = onPreviewBackup(text);
      if (!preview.ok) {
        setPendingBackupJson(null);
        setPendingPreview(null);
        setLocalError(preview.error);
        return;
      }
      setPendingBackupJson(text);
      setPendingPreview(preview.summary);
    } catch {
      setLocalError('Could not read selected backup file.');
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingBackupJson) return;
    setLocalError(null);
    soundEngine.uiClick();
    const res = await onImportBackup(pendingBackupJson);
    if (!res.ok) {
      setLocalError(res.message);
      return;
    }
    setPendingBackupJson(null);
    setPendingPreview(null);
    setRestoreMessage(res.message);
  };

  const displayError = localError || errorMessage;

  return (
    <div className="fixed inset-0 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <PlayExploreBackdrop />

      <div
        data-testid="first-run-setup"
        className="alteria-window relative z-10 w-full max-w-[460px] !rounded-[14px] overflow-hidden"
      >
        <PixelCornerRivets accent="cyan" />
        {/* Header Band */}
        <div className="alteria-header-weave px-5 pt-5 pb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="alteria-subcard-textured w-12 h-12 flex items-center justify-center shrink-0">
              <AlteriaCrestEmblem sizeClass="w-8 h-8" accent="cyan" label={APP_NAME} />
            </div>
            <div className="min-w-0">
              <h1 className="font-pixel text-base sm:text-lg text-[#f0f9ff] tracking-wide truncate ui-text-shadow">
                {APP_NAME}
              </h1>
              <p className="text-[11px] sm:text-xs text-[#9ec0e0] truncate">
                Solo Sanctuary · Saved locally on this device
              </p>
            </div>
          </div>
          <span className="alteria-qty-tag px-2 py-1 font-mono-num text-[10px] font-bold text-[#7dd3fc] shrink-0">
            {APP_VERSION}
          </span>
        </div>

        {/* Body */}
        <div className="p-5 flex flex-col gap-4">
          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-pixel text-[#bae6fd] flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#38bdf8]" />
                <span>Explorer Name</span>
              </span>
              <input
                type="text"
                data-testid="setup-explorer-name"
                value={explorerName}
                onChange={(e) => setExplorerName(e.target.value)}
                maxLength={16}
                placeholder="e.g. Nova"
                autoComplete="off"
                className="hud-input w-full px-3.5 py-2.5 text-sm font-semibold"
              />
              <span className="text-[10.5px] text-[#7ea1c4]">
                3–16 characters · Displayed in your world &amp; profile
              </span>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-pixel text-[#fde68a] flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[#f5b942]" />
                <span>World Name</span>
              </span>
              <input
                type="text"
                data-testid="setup-world-name"
                value={worldName}
                onChange={(e) => setWorldName(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                maxLength={20}
                placeholder="e.g. SANCTUARY"
                autoComplete="off"
                className="hud-input w-full px-3.5 py-2.5 text-sm font-mono-num font-bold uppercase tracking-wider"
              />
              <span className="text-[10.5px] text-[#7ea1c4]">
                3–20 letters, numbers, _ or - · Your unique Homeworld
              </span>
            </label>

            {displayError && (
              <div
                role="alert"
                data-testid="setup-error"
                className="rounded-[9px] border border-[#f87171]/65 bg-[#3b0b12]/80 px-3 py-2 text-xs text-[#fecaca]"
              >
                {displayError}
              </div>
            )}

            {restoreMessage && (
              <div className="rounded-[9px] border border-[#34d399]/65 bg-[#052e16]/80 px-3 py-2 text-xs text-[#a7f3d0] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{restoreMessage}</span>
              </div>
            )}

            <button
              type="submit"
              data-testid="setup-create-btn"
              disabled={!canCreate}
              className="hub-press-btn pixel-btn pixel-btn-emerald w-full !py-3 !text-xs sm:!text-sm font-pixel flex items-center justify-center gap-2 disabled:opacity-45"
            >
              <Sparkles className="w-4 h-4" />
              <span>{submitting ? 'Creating Sanctuary...' : 'Create & Start'}</span>
            </button>
          </form>

          {/* Optional Restore Backup Section */}
          <PixelFrameDivider accent="cyan" className="pt-0.5" />
          <div className="flex flex-col gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
            {!pendingPreview ? (
              <button
                type="button"
                data-testid="setup-restore-backup-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={submitting}
                className="hub-press-btn alteria-utility-btn w-full min-h-[42px] px-3 py-2 text-xs flex items-center justify-center gap-2 disabled:opacity-45"
              >
                <Upload className="w-3.5 h-3.5 text-[#7dd3fc]" />
                <span>Restore Backup JSON</span>
              </button>
            ) : (
              <div
                data-testid="setup-restore-preview"
                className="alteria-subcard-textured p-3 flex flex-col gap-2"
              >
                <div className="text-[11px] font-pixel text-[#7dd3fc]">
                  BACKUP READY TO RESTORE
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono-num">
                  <div className="text-[#96b7d8]">
                    Explorer: <strong className="text-[#ecf6ff]">{pendingPreview.explorerName}</strong>
                  </div>
                  <div className="text-[#96b7d8]">
                    World: <strong className="text-[#fde68a]">{pendingPreview.worldName}</strong>
                  </div>
                  <div className="text-[#96b7d8]">
                    Level: <strong className="text-[#6ee7b7]">Lv.{pendingPreview.level}</strong>
                  </div>
                  <div className="text-[#96b7d8]">
                    Core: <strong className="text-[#7dd3fc]">Lv.{pendingPreview.worldLevel}</strong>
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="setup-restore-confirm-btn"
                    onClick={handleConfirmRestore}
                    disabled={submitting}
                    className="hub-press-btn pixel-btn pixel-btn-primary flex-1 !py-1.5 !text-[11px]"
                  >
                    Restore Save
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
          </div>
        </div>
      </div>
    </div>
  );
};
