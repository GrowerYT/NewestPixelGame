import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Gamepad2,
  Pencil,
  Shield,
  Trash2,
  Upload,
  Vibrate,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { ACHIEVEMENTS, CROP_SPECS, ITEM_IDS, type PlayerStatKey } from '../../game/catalog.ts';
import type { GameConfig } from '../../game/config.ts';
import { formatHudNumber } from '../../game/format.ts';
import type { InventorySlot, UserRole } from '../../game/network.ts';
import type { BackupPreviewSummary } from '../../game/offline/localVirtualServer.ts';
import type { VisualSettings } from '../../game/postfx/qualityConfig.ts';
import { VisualFxSettingsPanel } from '../hud/VisualFxSettingsPanel.tsx';
import { sanitizeExplorerName } from '../../game/offline/localVirtualServer.ts';
import { getItemIconUrl, type EquippedWearables } from '../../game/pixelArt.ts';
import { getCropMasteryRequiredLevel, masteryXpForNextLevel } from '../../game/rules.ts';
import { AnimatedCurrencyValue } from '../AnimatedCurrencyValue.tsx';
import { DigiBitsIcon } from '../DigiBitsIcon.tsx';
import { PixobyteIcon } from '../PixobyteIcon.tsx';
import { RedGemIcon } from '../RedGemIcon.tsx';
import { MasteryCoinMedallionIcon } from '../hud/masteryCoinIcons.tsx';
import { SegmentedExperienceBar } from '../hud/profileHudTextures.tsx';
import { RoleBadgeIcon } from '../hud/RoleBadgeIcon.tsx';
import { PixelCornerRivets } from '../ui/PixelUiTextures.tsx';
import { HubAvatarStage } from './HubAvatarStage.tsx';
import {
  computeSafeProgressPct,
  countReadyAchievements,
  evaluateHubAchievements,
  filterHubAchievements,
  filterSoloAchievements,
  HUB_ACHIEVEMENT_FILTER_ORDER,
  HUB_PROFILE_VIEW_ORDER,
  paginateItems,
  resolveSlideDirection,
  type HubAchievementFilterId,
  type HubProfileViewId,
  type SlideDirection,
} from './hubLogic.ts';
import { HubVisualBannerButton } from './hubProfileBanners.tsx';

export interface HubProfilePageProps {
  playerName: string;
  role: UserRole;
  level: number;
  xp: number;
  nextXp: number;
  gems: number;
  alterbits: number;
  pixobytes: number;
  ownedWorldName: string | null;
  cropMasteryXp: number;
  cropMasteryLevel: number;
  farmablockMasteryXp: number;
  farmablockMasteryLevel: number;
  gameConfig: GameConfig;
  inventory: InventorySlot[];
  equipped: EquippedWearables;
  stats: Record<PlayerStatKey, number>;
  claimedAchievements: string[];
  muted: boolean;
  hapticsEnabled: boolean;
  touchEnabled: boolean;
  developerModeEnabled?: boolean;
  showFpsHz?: boolean;
  isPortrait: boolean;
  compactLandscape?: boolean;
  compactWidth?: boolean;
  achievementsPageSize?: number;
  wardrobeAssignPageSize?: number;
  onExitProfile?: () => void;
  onRenameProfile: (nextName: string) => Promise<{ ok: boolean; error?: string }>;
  onEquipWearable: (itemId: number) => void;
  onClaimAchievement: (achievementId: string) => void;
  onToggleMute: () => void;
  onToggleHaptics: () => void;
  onToggleTouch: () => void;
  onToggleDeveloperMode?: () => void;
  onToggleShowFpsHz?: () => void;
  onVisualSettingsChange?: (settings: VisualSettings) => void;
  onOpenDeveloperTools?: () => void;
  onExportBackup: () => Promise<void>;
  onPreviewBackup: (
    jsonText: string
  ) => { ok: true; summary: BackupPreviewSummary } | { ok: false; error: string };
  onImportBackup: (jsonText: string) => Promise<{ ok: boolean; message: string }>;
  onResetEverything: () => Promise<void>;
  onUiClick: () => void;
}

const PROFILE_BANNER_VIEWS: ReadonlyArray<{
  id: 'masteries' | 'achievements' | 'settings';
  ariaLabel: string;
}> = [
  { id: 'masteries', ariaLabel: 'Masteries' },
  { id: 'achievements', ariaLabel: 'Achievements' },
  { id: 'settings', ariaLabel: 'Settings' },
];

const ACHIEVEMENT_FILTER_LABELS: Record<HubAchievementFilterId, string> = {
  all: 'All',
  ready: 'Ready',
  in_progress: 'Active',
  claimed: 'Done',
};

const AnimatedToggleRow: React.FC<{
  testId: string;
  label: string;
  checked: boolean;
  compact?: boolean;
  icon: React.ReactNode;
  onToggle: () => void;
}> = ({ testId, label, checked, compact = false, icon, onToggle }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    data-testid={testId}
    onClick={onToggle}
    className={`w-full text-left alteria-subcard-textured hover:border-[#38bdf8]/80 active:bg-[#0a1d3b] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#38bdf8] ${
      compact ? 'min-h-[40px] px-2.5 py-1.5 gap-2' : 'min-h-[44px] px-3 py-2 gap-2.5'
    } flex items-center justify-between`}
  >
    <div className="flex items-center gap-2 min-w-0">
      <span
        className={`${
          compact ? 'w-6.5 h-6.5' : 'w-7 h-7'
        } rounded-[6px] bg-[#091c3a] flex items-center justify-center text-[#7dd3fc] shrink-0`}
      >
        {icon}
      </span>
      <span
        className={`${
          compact ? 'text-[11px]' : 'text-xs'
        } font-semibold text-[#ecf6ff] leading-tight truncate`}
      >
        {label}
      </span>
    </div>
    <span
      aria-hidden="true"
      className={`hub-toggle-track relative shrink-0 w-10 h-5.5 rounded-[6px] border flex items-center ${
        checked
          ? 'bg-[#0ea5e9]/35 border-[#38bdf8]'
          : 'bg-[#09152b] border-[#36628f]/70'
      }`}
    >
      <span
        className={`hub-toggle-thumb block w-3.5 h-3.5 rounded-[4px] border shadow-sm ${
          checked
            ? 'translate-x-[19px] bg-[#7dd3fc] border-[#e0f2fe]/70'
            : 'translate-x-[3px] bg-[#64748b] border-[#94a3b8]/45'
        }`}
      />
    </span>
  </button>
);

export const HubProfilePage: React.FC<HubProfilePageProps> = ({
  playerName,
  role: _role,
  level,
  xp,
  nextXp,
  gems,
  alterbits,
  pixobytes,
  ownedWorldName,
  cropMasteryXp,
  cropMasteryLevel,
  farmablockMasteryXp,
  farmablockMasteryLevel,
  gameConfig,
  inventory: _inventory,
  equipped,
  stats,
  claimedAchievements,
  muted,
  hapticsEnabled,
  touchEnabled,
  developerModeEnabled = false,
  showFpsHz = true,
  isPortrait: _isPortrait,
  compactLandscape = false,
  compactWidth = false,
  achievementsPageSize = 5,
  wardrobeAssignPageSize: _wardrobeAssignPageSize,
  onExitProfile,
  onRenameProfile,
  onEquipWearable: _onEquipWearable,
  onClaimAchievement,
  onToggleMute,
  onToggleHaptics,
  onToggleTouch,
  onToggleDeveloperMode,
  onToggleShowFpsHz,
  onVisualSettingsChange,
  onOpenDeveloperTools: _onOpenDeveloperTools,
  onExportBackup,
  onPreviewBackup,
  onImportBackup,
  onResetEverything,
  onUiClick,
}) => {
  void _role;
  void _inventory;
  void _isPortrait;
  void _wardrobeAssignPageSize;
  void _onEquipWearable;
  void _onOpenDeveloperTools;

  const [activeView, setActiveView] = useState<HubProfileViewId>('overview');
  const [slideDir, setSlideDir] = useState<SlideDirection>('right');
  const [achFilter, setAchFilter] = useState<HubAchievementFilterId>('all');
  const [achSlideDir, setAchSlideDir] = useState<SlideDirection>('right');
  const [achPage, setAchPage] = useState(1);
  const [claimedAnimId, setClaimedAnimId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pendingBackupJson, setPendingBackupJson] = useState<string | null>(null);
  const [pendingPreview, setPendingPreview] = useState<BackupPreviewSummary | null>(null);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const soloAchievements = useMemo(() => filterSoloAchievements(ACHIEVEMENTS), []);

  const readyAchievementsCount = useMemo(
    () => countReadyAchievements(ACHIEVEMENTS, stats, claimedAchievements),
    [stats, claimedAchievements]
  );

  const evaluatedAchievements = useMemo(
    () => evaluateHubAchievements(ACHIEVEMENTS, stats, claimedAchievements),
    [stats, claimedAchievements]
  );

  const filteredAchievements = useMemo(
    () => filterHubAchievements(evaluatedAchievements, achFilter),
    [evaluatedAchievements, achFilter]
  );

  const achPaginated = useMemo(
    () => paginateItems(filteredAchievements, achPage, achievementsPageSize),
    [filteredAchievements, achPage, achievementsPageSize]
  );

  useEffect(() => {
    if (achPaginated.page !== achPage) {
      setAchPage(achPaginated.page);
    }
  }, [achPaginated.page, achPage]);

  const xpPct = computeSafeProgressPct(xp, nextXp);
  const cropNextXp = masteryXpForNextLevel(
    cropMasteryLevel,
    gameConfig.datasets?.cropMastery ?? 'crop'
  );
  const cropPct = computeSafeProgressPct(cropMasteryXp, cropNextXp);
  const farmNextXp = masteryXpForNextLevel(
    farmablockMasteryLevel,
    gameConfig.datasets?.farmablockMastery ?? 'farmablock'
  );
  const farmPct = computeSafeProgressPct(farmablockMasteryXp, farmNextXp);

  const cropUnlockRoadmap = useMemo(
    () =>
      CROP_SPECS.map((spec) => {
        const requiredLevel = getCropMasteryRequiredLevel(spec.seedId);
        return {
          spec,
          requiredLevel,
          unlocked: cropMasteryLevel >= requiredLevel,
        };
      }),
    [cropMasteryLevel]
  );

  const unlockedCropCount = useMemo(
    () => cropUnlockRoadmap.filter((entry) => entry.unlocked).length,
    [cropUnlockRoadmap]
  );

  const handleSelectView = (next: HubProfileViewId) => {
    onUiClick();
    // Tapping the active banner toggles back to the default Profile Overview state
    const targetView: HubProfileViewId = next === activeView ? 'overview' : next;
    setSlideDir(resolveSlideDirection(HUB_PROFILE_VIEW_ORDER, activeView, targetView));
    setActiveView(targetView);
    if (targetView !== 'settings') {
      setConfirmResetAll(false);
    }
  };

  const handleSelectAchFilter = (next: HubAchievementFilterId) => {
    if (next === achFilter) return;
    onUiClick();
    setAchSlideDir(resolveSlideDirection(HUB_ACHIEVEMENT_FILTER_ORDER, achFilter, next));
    setAchFilter(next);
    setAchPage(1);
  };

  const handleChangeAchPage = (nextPage: number) => {
    if (nextPage === achPaginated.page) return;
    onUiClick();
    setAchSlideDir(nextPage > achPaginated.page ? 'right' : 'left');
    setAchPage(nextPage);
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeExplorerName(nameDraft);
    if (clean.length < 3) {
      setNameError('3–16 characters.');
      return;
    }
    setBusy(true);
    setNameError(null);
    const res = await onRenameProfile(clean);
    setBusy(false);
    if (!res.ok) {
      setNameError(res.error ?? 'Rename failed.');
      return;
    }
    setEditingName(false);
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
      setBackupError('Failed to read backup.');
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

  const handleResetEverything = async () => {
    if (!confirmResetAll) {
      onUiClick();
      setConfirmResetAll(true);
      return;
    }
    setBusy(true);
    onUiClick();
    await onResetEverything();
    setBusy(false);
  };

  return (
    <section
      data-testid="hub-panel-profile"
      aria-label="Explorer Profile"
      className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#040a17]/94"
    >
      {/* Borderless Full-Screen Top Header */}
      <header className="shrink-0 h-13 px-3 sm:px-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {onExitProfile && (
            <button
              type="button"
              data-testid="profile-exit-hub"
              onClick={() => {
                onUiClick();
                if (activeView !== 'overview') {
                  setActiveView('overview');
                  setConfirmResetAll(false);
                } else {
                  onExitProfile();
                }
              }}
              className="hub-press-btn min-h-[36px] px-2.5 rounded-[8px] border border-[#36628f]/60 bg-[#081934]/90 hover:border-[#38bdf8] text-xs font-pixel text-[#ecf6ff] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>{activeView !== 'overview' ? 'Profile' : 'Back'}</span>
            </button>
          )}
        </div>

        {/* Minimal Borderless Currency Readout */}
        <div className="flex items-center gap-3 font-mono-num text-xs font-bold shrink-0">
          <span className="inline-flex items-center gap-1 text-[#fca5a5]">
            <AnimatedCurrencyValue value={gems} />
            <RedGemIcon className="w-3.5 h-3.5 shrink-0" />
          </span>
          <span className="inline-flex items-center gap-1 text-[#7dd3fc]">
            <AnimatedCurrencyValue value={alterbits} />
            <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
          </span>
          {pixobytes > 0 && (
            <span className="inline-flex items-center gap-1 text-[#c4b5fd]">
              <AnimatedCurrencyValue value={pixobytes} />
              <PixobyteIcon size={14} className="shrink-0" />
            </span>
          )}
        </div>
      </header>

      {/* Main Centered Container */}
      <div
        className={`flex-1 min-h-0 flex flex-col max-w-4xl w-full mx-auto ${
          compactWidth ? 'overflow-y-auto no-scrollbar' : 'overflow-hidden'
        } ${compactLandscape ? 'px-2.5 pb-2 gap-1.5' : 'px-3 sm:px-5 pb-3 sm:pb-4 gap-2.5'}`}
      >
        {/* Compact Visual Explorer Hero Strip */}
        <div
          className={`alteria-card-textured relative overflow-hidden ${
            compactLandscape ? 'px-2.5 py-1.5 gap-2' : 'px-3 py-2.5 gap-3'
          } flex items-center justify-between shrink-0`}
        >
          <PixelCornerRivets accent="cyan" />
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <HubAvatarStage
              equipped={equipped}
              isAdmin={false}
              size={compactLandscape ? 'xs' : 'sm'}
            />
            <div className="min-w-0 flex-1">
              {!editingName ? (
                <div className="flex items-center gap-1.5 min-w-0">
                  <RoleBadgeIcon kind="owner" className="w-4 h-4 shrink-0" />
                  <h1
                    data-testid="hub-profile-name"
                    className={`alteria-font-art ${
                      compactLandscape ? 'text-sm' : 'text-base sm:text-lg'
                    } text-[#ecf6ff] leading-tight truncate`}
                  >
                    {playerName}
                  </h1>
                  <button
                    type="button"
                    data-testid="hub-profile-rename-btn"
                    onClick={() => {
                      onUiClick();
                      setNameDraft(playerName);
                      setNameError(null);
                      setEditingName(true);
                    }}
                    title="Rename Explorer"
                    aria-label="Rename Explorer"
                    className="p-1 rounded-[6px] border border-[#36628f]/45 bg-[#081a36]/80 text-[#7dd3fc] hover:border-[#38bdf8] cursor-pointer shrink-0"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSaveName} className="flex items-center gap-1.5 flex-wrap">
                  <input
                    type="text"
                    data-testid="hub-profile-rename-input"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    maxLength={16}
                    className="hud-input px-2 py-0.5 text-xs font-semibold w-32"
                    autoFocus
                  />
                  <button
                    type="submit"
                    data-testid="hub-profile-rename-save"
                    disabled={busy}
                    className="p-1 rounded-[6px] border border-[#34d399]/70 bg-[#065f46] text-[#ecfdf5] cursor-pointer"
                    aria-label="Save Explorer Name"
                  >
                    <Check className="w-3 h-3" />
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
                    <X className="w-3 h-3" />
                  </button>
                </form>
              )}
              {nameError && <p className="text-[10px] text-[#fca5a5] mt-0.5">{nameError}</p>}

              {/* Integrated Compact Level + XP Bar */}
              <div className="mt-1.5 flex items-center gap-2 max-w-sm">
                <span className="font-mono-num text-[10.5px] font-bold text-[#fde68a] shrink-0">
                  Lv.{formatHudNumber(level)}
                </span>
                <div className="flex-1 min-w-0">
                  <SegmentedExperienceBar
                    kind="player_xp"
                    targetPct={xpPct}
                    durationMs={700}
                    compact={true}
                  />
                </div>
                {ownedWorldName && (
                  <span className="hidden sm:inline font-mono-num text-[10px] text-[#6ee7b7] truncate shrink-0">
                    {ownedWorldName}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Visual-Only Compact Pixel-Art Banner Selector (Masteries | Achievements | Settings) */}
        <div
          role="tablist"
          aria-label="Profile Sections"
          className="grid grid-cols-3 gap-2 shrink-0"
        >
          {PROFILE_BANNER_VIEWS.map(({ id, ariaLabel }) => (
            <HubVisualBannerButton
              key={id}
              kind={id}
              active={activeView === id}
              badgeCount={id === 'achievements' ? readyAchievementsCount : undefined}
              compact={true}
              testId={`hub-profile-tab-${id}`}
              ariaLabel={ariaLabel}
              onClick={() => handleSelectView(id)}
            />
          ))}
        </div>

        {/* Active Full-Scale Content Stage (No outer box-in-box border) */}
        <div
          key={`${activeView}-${slideDir}`}
          className={`flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden ${
            slideDir === 'right' ? 'hub-subview-right' : 'hub-subview-left'
          }`}
        >
          {activeView === 'overview' && (
            <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-y-auto no-scrollbar">
              {/* Compact Visual Mastery Progress Tiles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleSelectView('masteries')}
                  className="hub-press-btn text-left alteria-card-textured alteria-card-textured--emerald hover:border-[#34d399] p-2.5 flex flex-col gap-1.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <MasteryCoinMedallionIcon kind="crop_xp" size="sm" />
                      <span className="text-xs font-bold text-[#6ee7b7] truncate">
                        Crop
                      </span>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-[#a7f3d0]">
                      Lv.{formatHudNumber(cropMasteryLevel)}
                    </span>
                  </div>
                  <SegmentedExperienceBar
                    kind="crop_xp"
                    targetPct={cropPct}
                    durationMs={700}
                    compact={true}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectView('masteries')}
                  className="hub-press-btn text-left alteria-card-textured hover:border-[#38bdf8] p-2.5 flex flex-col gap-1.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <MasteryCoinMedallionIcon kind="farmablock_xp" size="sm" />
                      <span className="text-xs font-bold text-[#7dd3fc] truncate">
                        Farmablock
                      </span>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-[#bae6fd]">
                      Lv.{formatHudNumber(farmablockMasteryLevel)}
                    </span>
                  </div>
                  <SegmentedExperienceBar
                    kind="farmablock_xp"
                    targetPct={farmPct}
                    durationMs={700}
                    compact={true}
                  />
                </button>
              </div>

              {/* Minimal Compact Stat Chips */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 shrink-0">
                {[
                  { label: 'Mined', value: stats.blocksBroken ?? 0 },
                  { label: 'Built', value: stats.blocksPlaced ?? 0 },
                  { label: 'Harvests', value: stats.treesHarvested ?? 0 },
                  { label: 'Trades', value: stats.storePurchases ?? 0 },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-[9px] bg-[#07162c]/85 px-2.5 py-2 flex items-center justify-between gap-1.5"
                  >
                    <span className="text-[10.5px] text-[#96b7d8] truncate">
                      {metric.label}
                    </span>
                    <span className="font-mono-num tabular-nums text-xs sm:text-sm font-bold text-[#ecf6ff]">
                      {formatHudNumber(metric.value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeView === 'masteries' && (
            <div
              data-testid="hub-profile-masteries-view"
              className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-y-auto no-scrollbar"
            >
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 shrink-0">
                <div className="alteria-card-textured alteria-card-textured--emerald p-3 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <MasteryCoinMedallionIcon kind="crop_xp" size="md" />
                      <span className="font-pixel text-xs text-[#6ee7b7] truncate">Crop</span>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-[#a7f3d0]">
                      Lv.{formatHudNumber(cropMasteryLevel)} · {unlockedCropCount}/{CROP_SPECS.length}
                    </span>
                  </div>
                  <SegmentedExperienceBar
                    kind="crop_xp"
                    targetPct={cropPct}
                    durationMs={700}
                    compact={true}
                  />
                </div>

                <div className="alteria-card-textured p-3 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <MasteryCoinMedallionIcon kind="farmablock_xp" size="md" />
                      <span className="font-pixel text-xs text-[#7dd3fc] truncate">Farmablock</span>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-[#bae6fd]">
                      Lv.{formatHudNumber(farmablockMasteryLevel)} · T{Math.min(5, Math.max(1, Math.ceil(farmablockMasteryLevel / 2)))}
                    </span>
                  </div>
                  <SegmentedExperienceBar
                    kind="farmablock_xp"
                    targetPct={farmPct}
                    durationMs={700}
                    compact={true}
                  />
                </div>
              </div>

              {/* Compact Icon-First Crop Unlock Grid */}
              <div className="rounded-[10px] bg-[#06142a]/85 p-2.5 flex flex-col gap-2">
                <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-1.5">
                  {cropUnlockRoadmap.map(({ spec, requiredLevel, unlocked }) => (
                    <div
                      key={spec.seedId}
                      title={`${spec.name} (Lv.${requiredLevel})`}
                      className={`rounded-[7px] border px-2 py-1.5 flex items-center justify-between gap-1.5 ${
                        unlocked
                          ? 'alteria-slot-equipped'
                          : 'border-[#36628f]/35 bg-[#040d1f]/80 opacity-65'
                      }`}
                    >
                      <img
                        src={getItemIconUrl(spec.cropItemId)}
                        alt={spec.name}
                        className="w-6 h-6 pixelated shrink-0"
                        referrerPolicy="no-referrer"
                      />
                      <span className="font-mono-num text-[10px] font-bold text-[#cbe4fa]">
                        Lv.{requiredLevel}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Compact Matteragen Tier Strip */}
              <div className="grid grid-cols-5 gap-1.5 shrink-0">
                {[
                  { tier: 1, name: 'Botanical', itemId: ITEM_IDS.MATTERAGEN_BOTANICAL },
                  { tier: 2, name: 'Geomineral', itemId: ITEM_IDS.MATTERAGEN_GEOMINERAL },
                  { tier: 3, name: 'Luminescent', itemId: ITEM_IDS.MATTERAGEN_LUMINESCENT },
                  { tier: 4, name: 'Arcane', itemId: ITEM_IDS.MATTERAGEN_ARCANE },
                  { tier: 5, name: 'Cosmic', itemId: ITEM_IDS.MATTERAGEN_COSMIC },
                ].map((m) => (
                  <div
                    key={m.tier}
                    title={`${m.name} · Tier ${m.tier}`}
                    className="rounded-[8px] bg-[#061830]/85 py-2 px-1.5 flex flex-col items-center gap-1"
                  >
                    <img
                      src={getItemIconUrl(m.itemId)}
                      alt={m.name}
                      className="w-6 h-6 pixelated shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <span className="font-mono-num text-[10px] font-bold text-[#7dd3fc]">
                      T{m.tier}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeView === 'achievements' && (
            <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
              <div className="flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {HUB_ACHIEVEMENT_FILTER_ORDER.map((f) => {
                    const active = achFilter === f;
                    return (
                      <button
                        key={f}
                        type="button"
                        onClick={() => handleSelectAchFilter(f)}
                        className={`hub-press-btn min-h-[30px] px-2.5 py-0.5 rounded-[7px] border font-pixel text-[10px] whitespace-nowrap cursor-pointer ${
                          active
                            ? 'alteria-slot-active-cyan text-[#f0f9ff]'
                            : 'alteria-subcard-textured text-[#96b7d8] hover:text-[#ecf6ff]'
                        }`}
                      >
                        {ACHIEVEMENT_FILTER_LABELS[f]}
                      </button>
                    );
                  })}
                </div>
                <span className="font-mono-num text-[11px] font-bold text-[#96b7d8] shrink-0">
                  {claimedAchievements.length}/{soloAchievements.length}
                </span>
              </div>

              <div
                key={`${achFilter}-${achPaginated.page}-${achSlideDir}`}
                className={`flex-1 min-h-0 flex flex-col gap-1.5 overflow-y-auto no-scrollbar ${
                  achSlideDir === 'right' ? 'hub-subview-right' : 'hub-subview-left'
                }`}
              >
                {achPaginated.pageItems.length === 0 ? (
                  <div className="rounded-[9px] bg-[#06142a]/80 p-4 text-center text-xs text-[#96b7d8]">
                    None
                  </div>
                ) : (
                  achPaginated.pageItems.map(({ def, progress, pct, claimed, ready }) => (
                    <div
                      key={def.id}
                      className={`rounded-[9px] border px-2.5 py-2 flex flex-col gap-1.5 ${
                        claimedAnimId === def.id ? 'hub-reward-pop' : ''
                      } ${
                        ready
                          ? 'alteria-card-textured alteria-card-textured--emerald'
                          : 'alteria-subcard-textured'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1 flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-[#f8fafc] truncate">
                            {def.name}
                          </span>
                          <span className="text-[10px] text-[#96b7d8] font-mono-num">
                            {formatHudNumber(progress)}/{formatHudNumber(def.target)}
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-mono-num text-[#fca5a5] font-bold">
                            +{formatHudNumber(def.gemReward)}
                            <RedGemIcon className="w-2.5 h-2.5" />
                          </span>
                        </div>
                        {claimed ? (
                          <CheckCircle2 className="w-4 h-4 text-[#6ee7b7] shrink-0" />
                        ) : (
                          <button
                            type="button"
                            disabled={!ready}
                            onClick={() => {
                              onUiClick();
                              setClaimedAnimId(def.id);
                              onClaimAchievement(def.id);
                            }}
                            className="hub-press-btn pixel-btn pixel-btn-emerald min-h-[30px] !px-2.5 disabled:opacity-35 text-[10px] shrink-0"
                          >
                            Claim
                          </button>
                        )}
                      </div>
                      <div className="h-1.5 w-full rounded-[3px] bg-[#030814] overflow-hidden">
                        <div
                          className={`h-full rounded-[3px] ${
                            claimed || ready ? 'bg-[#34d399]' : 'bg-[#38bdf8]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>

              {achPaginated.totalPages > 1 && (
                <div className="shrink-0 flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    disabled={!achPaginated.hasPrev}
                    onClick={() => handleChangeAchPage(achPaginated.page - 1)}
                    className="alteria-utility-btn min-h-[30px] px-2.5 text-[10.5px] flex items-center gap-1 disabled:opacity-35"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono-num text-[11px] text-[#96b7d8]">
                    {achPaginated.page}/{achPaginated.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={!achPaginated.hasNext}
                    onClick={() => handleChangeAchPage(achPaginated.page + 1)}
                    className="alteria-utility-btn min-h-[30px] px-2.5 text-[10.5px] flex items-center gap-1 disabled:opacity-35"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {activeView === 'settings' && (
            <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-y-auto no-scrollbar">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 shrink-0">
                <AnimatedToggleRow
                  testId="hub-toggle-sound"
                  label="Sound"
                  checked={!muted}
                  compact={compactLandscape || compactWidth}
                  icon={muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  onToggle={onToggleMute}
                />
                <AnimatedToggleRow
                  testId="hub-toggle-haptics"
                  label="Haptics"
                  checked={hapticsEnabled}
                  compact={compactLandscape || compactWidth}
                  icon={<Vibrate className="w-4 h-4" />}
                  onToggle={onToggleHaptics}
                />
                <AnimatedToggleRow
                  testId="hub-toggle-touch"
                  label="Touch Controls"
                  checked={touchEnabled}
                  compact={compactLandscape || compactWidth}
                  icon={<Gamepad2 className="w-4 h-4" />}
                  onToggle={onToggleTouch}
                />
                {onToggleShowFpsHz && (
                  <AnimatedToggleRow
                    testId="hub-toggle-fps-hz"
                    label="FPS / Hz"
                    checked={showFpsHz}
                    compact={compactLandscape || compactWidth}
                    icon={<Activity className="w-4 h-4" />}
                    onToggle={onToggleShowFpsHz}
                  />
                )}
              </div>

              <VisualFxSettingsPanel
                onChange={(next) => {
                  onUiClick();
                  onVisualSettingsChange?.(next);
                }}
              />

              {onToggleDeveloperMode && (
                <div className="shrink-0">
                  <AnimatedToggleRow
                    testId="hub-toggle-developer-tools"
                    label="Developer Mode (In-World)"
                    checked={developerModeEnabled}
                    compact={compactLandscape || compactWidth}
                    icon={<Wrench className="w-4 h-4 text-[#f5b942]" />}
                    onToggle={() => {
                      onUiClick();
                      onToggleDeveloperMode();
                    }}
                  />
                </div>
              )}

              <div className="rounded-[10px] bg-[#06142a]/85 p-2.5 flex flex-col gap-2 shrink-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    data-testid="hub-profile-export-btn"
                    disabled={busy}
                    onClick={async () => {
                      onUiClick();
                      setBackupError(null);
                      setBackupNotice(null);
                      await onExportBackup();
                      setBackupNotice('Exported.');
                    }}
                    className="hub-press-btn alteria-utility-btn min-h-[38px] px-2.5 py-1.5 text-xs flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5 text-[#7dd3fc]" />
                    <span>Export</span>
                  </button>
                  <button
                    type="button"
                    data-testid="hub-profile-import-btn"
                    disabled={busy}
                    onClick={() => {
                      onUiClick();
                      fileInputRef.current?.click();
                    }}
                    className="hub-press-btn alteria-utility-btn min-h-[38px] px-2.5 py-1.5 text-xs flex items-center justify-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#6ee7b7]" />
                    <span>Import</span>
                  </button>
                </div>
                {pendingPreview && (
                  <div className="rounded-[8px] border border-[#38bdf8]/60 bg-[#081b38]/92 p-2 flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-pixel text-[#7dd3fc] truncate">
                      {pendingPreview.explorerName} · {pendingPreview.worldName}
                    </span>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={handleConfirmRestore}
                        disabled={busy}
                        className="pixel-btn pixel-btn-primary !px-2.5 !py-1 !text-[10px]"
                      >
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingBackupJson(null);
                          setPendingPreview(null);
                        }}
                        className="alteria-utility-btn px-2 py-1 text-[10px]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
                {backupNotice && (
                  <div className="text-[10.5px] text-[#6ee7b7]">{backupNotice}</div>
                )}
                {backupError && <div className="text-[10.5px] text-[#fca5a5]">{backupError}</div>}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1 shrink-0">
                {confirmResetAll && (
                  <button
                    type="button"
                    onClick={() => setConfirmResetAll(false)}
                    className="alteria-utility-btn px-2.5 py-1.5 text-[10.5px]"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="button"
                  data-testid="hub-reset-everything-btn"
                  disabled={busy}
                  onClick={handleResetEverything}
                  className={`hub-press-btn min-h-[36px] px-3 py-1.5 rounded-[8px] border font-pixel text-[10.5px] flex items-center gap-1.5 cursor-pointer ${
                    confirmResetAll
                      ? 'bg-[#991b1b] border-[#f87171] text-[#fef2f2]'
                      : 'bg-[#2a0910]/85 border-[#f87171]/50 text-[#fca5a5]'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{confirmResetAll ? 'Confirm Wipe' : 'Reset Save'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
