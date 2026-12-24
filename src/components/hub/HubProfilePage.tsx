import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Gamepad2,
  Pencil,
  Settings,
  Shield,
  Shirt,
  Sparkles,
  Trash2,
  Upload,
  User,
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
import { sanitizeExplorerName } from '../../game/offline/localVirtualServer.ts';
import { getItemIconUrl, type EquippedWearables } from '../../game/pixelArt.ts';
import { getCropMasteryRequiredLevel, masteryXpForNextLevel } from '../../game/rules.ts';
import { AnimatedCurrencyValue } from '../AnimatedCurrencyValue.tsx';
import { DigiBitsIcon } from '../DigiBitsIcon.tsx';
import { PixobyteIcon } from '../PixobyteIcon.tsx';
import { RedGemIcon } from '../RedGemIcon.tsx';
import { MasteryCoinMedallionIcon } from '../hud/masteryCoinIcons.tsx';
import { ProfileGearQuickView } from '../hud/ProfileGearQuickView.tsx';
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
  onRenameProfile: (nextName: string) => Promise<{ ok: boolean; error?: string }>;
  onEquipWearable: (itemId: number) => void;
  onClaimAchievement: (achievementId: string) => void;
  onToggleMute: () => void;
  onToggleHaptics: () => void;
  onToggleTouch: () => void;
  onToggleDeveloperMode?: () => void;
  onToggleShowFpsHz?: () => void;
  onOpenDeveloperTools?: () => void;
  onExportBackup: () => Promise<void>;
  onPreviewBackup: (
    jsonText: string
  ) => { ok: true; summary: BackupPreviewSummary } | { ok: false; error: string };
  onImportBackup: (jsonText: string) => Promise<{ ok: boolean; message: string }>;
  onResetEverything: () => Promise<void>;
  onUiClick: () => void;
}

const PROFILE_VIEWS: ReadonlyArray<{
  id: HubProfileViewId;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: User },
  { id: 'masteries', label: 'Masteries', icon: Sparkles },
  { id: 'wardrobe', label: 'Wardrobe', icon: Shirt },
  { id: 'achievements', label: 'Achievements', icon: Award },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const ACHIEVEMENT_FILTER_LABELS: Record<HubAchievementFilterId, string> = {
  all: 'All',
  ready: 'Ready',
  in_progress: 'In Progress',
  claimed: 'Claimed',
};

const AnimatedToggleRow: React.FC<{
  testId: string;
  label: string;
  description: string;
  checked: boolean;
  compact?: boolean;
  icon: React.ReactNode;
  onToggle: () => void;
}> = ({ testId, label, description, checked, compact = false, icon, onToggle }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    data-testid={testId}
    onClick={onToggle}
    className={`w-full text-left alteria-subcard-textured hover:border-[#38bdf8]/80 active:bg-[#0a1d3b] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#38bdf8] ${
      compact
        ? 'min-h-[44px] px-2.5 py-1.5 gap-2'
        : 'min-h-[48px] px-3 py-2 sm:px-3.5 sm:py-2.5 gap-3'
    } flex items-center justify-between`}
  >
    <div className="flex items-center gap-2.5 min-w-0">
      <span
        className={`${
          compact ? 'w-7 h-7' : 'w-8 h-8'
        } rounded-[7px] border border-[#36628f]/65 bg-[#091c3a] flex items-center justify-center text-[#7dd3fc] shrink-0 shadow-[inset_0_1px_0_rgba(186,230,253,0.18)]`}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <div
          className={`${
            compact ? 'text-[11px]' : 'text-xs sm:text-sm'
          } font-semibold text-[#ecf6ff] leading-tight truncate`}
        >
          {label}
        </div>
        {!compact && (
          <div className="text-[10.5px] sm:text-[11px] text-[#96b7d8] mt-0.5 leading-snug truncate">
            {description}
          </div>
        )}
      </div>
    </div>
    <span
      aria-hidden="true"
      className={`hub-toggle-track relative shrink-0 w-11 h-6 rounded-[6px] border flex items-center ${
        checked
          ? 'bg-[#0ea5e9]/35 border-[#38bdf8] shadow-[inset_0_1px_0_rgba(186,230,253,0.28),0_0_10px_rgba(56,189,248,0.25)]'
          : 'bg-[#09152b] border-[#36628f]/70'
      }`}
    >
      <span
        className={`hub-toggle-thumb block w-4 h-4 rounded-[4px] border shadow-sm ${
          checked
            ? 'translate-x-[22px] bg-[#7dd3fc] border-[#e0f2fe]/70'
            : 'translate-x-[3px] bg-[#64748b] border-[#94a3b8]/45'
        }`}
      />
    </span>
  </button>
);

export const HubProfilePage: React.FC<HubProfilePageProps> = ({
  playerName,
  role,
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
  inventory,
  equipped,
  stats,
  claimedAchievements,
  muted,
  hapticsEnabled,
  touchEnabled,
  developerModeEnabled = false,
  showFpsHz = true,
  isPortrait,
  compactLandscape = false,
  compactWidth = false,
  achievementsPageSize = 4,
  wardrobeAssignPageSize = 4,
  onRenameProfile,
  onEquipWearable,
  onClaimAchievement,
  onToggleMute,
  onToggleHaptics,
  onToggleTouch,
  onToggleDeveloperMode,
  onToggleShowFpsHz,
  onOpenDeveloperTools,
  onExportBackup,
  onPreviewBackup,
  onImportBackup,
  onResetEverything,
  onUiClick,
}) => {
  const [activeView, setActiveView] = useState<HubProfileViewId>('overview');
  const [slideDir, setSlideDir] = useState<SlideDirection>('right');
  const [achFilter, setAchFilter] = useState<HubAchievementFilterId>('all');
  const [achSlideDir, setAchSlideDir] = useState<SlideDirection>('right');
  const [achPage, setAchPage] = useState(1);
  const [avatarPulseSeq, setAvatarPulseSeq] = useState(0);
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
    if (next === activeView) return;
    onUiClick();
    setSlideDir(resolveSlideDirection(HUB_PROFILE_VIEW_ORDER, activeView, next));
    setActiveView(next);
    if (next !== 'settings') {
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
      setNameError('Explorer Name must be 3–16 characters.');
      return;
    }
    setBusy(true);
    setNameError(null);
    const res = await onRenameProfile(clean);
    setBusy(false);
    if (!res.ok) {
      setNameError(res.error ?? 'Could not rename explorer.');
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
      className={`flex-1 min-h-0 flex flex-col ${
        compactWidth ? 'overflow-y-auto no-scrollbar' : 'overflow-hidden'
      } ${compactLandscape ? 'p-1.5 gap-1.5' : 'p-2.5 sm:p-4 gap-2 sm:gap-3'}`}
    >
      {/* Persistent Explorer Pedestal */}
      <div
        className={`alteria-card-textured relative overflow-hidden ${
          compactLandscape ? 'px-2.5 py-1.5 gap-2' : 'p-2.5 sm:p-3.5 gap-2.5'
        } flex items-center justify-between shrink-0`}
      >
        <PixelCornerRivets accent="cyan" />
        <div className="flex items-center gap-2.5 min-w-0">
          <HubAvatarStage
            equipped={equipped}
            isAdmin={false}
            size={compactLandscape ? 'xs' : 'sm'}
            pulseSeq={avatarPulseSeq}
          />
          <div className="min-w-0">
            {!editingName ? (
              <div className="flex items-center gap-1.5 min-w-0">
                <RoleBadgeIcon kind="owner" className="w-4 h-4 shrink-0" />
                <h1
                  data-testid="hub-profile-name"
                  className={`alteria-font-art ${
                    compactLandscape ? 'text-sm' : 'text-base sm:text-xl'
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
                  className="p-1 rounded-[6px] border border-[#36628f]/50 bg-[#081a36] text-[#7dd3fc] hover:border-[#38bdf8] cursor-pointer shrink-0"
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
                  className="hud-input px-2 py-0.5 text-xs sm:text-sm font-semibold w-36"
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
            {nameError && <p className="text-[10.5px] text-[#fca5a5] mt-0.5">{nameError}</p>}
            <div className="flex items-center gap-1.5 text-[10.5px] sm:text-[11px] text-[#96b7d8] mt-0.5 flex-wrap">
              <span className="text-[#7dd3fc] font-semibold">Solo Explorer</span>
              <span aria-hidden="true" className="opacity-45">
                ·
              </span>
              <span className="font-mono-num tabular-nums font-bold text-[#fde68a]">
                Lv.{formatHudNumber(level)}
              </span>
              {ownedWorldName && (
                <>
                  <span aria-hidden="true" className="opacity-45">
                    ·
                  </span>
                  <span className="text-[#6ee7b7] truncate">{ownedWorldName}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-2 shrink-0 font-mono-num text-xs">
          <span className="alteria-subcard-textured px-2.5 py-1 inline-flex items-center gap-1.5 text-[#fca5a5] font-bold">
            <AnimatedCurrencyValue value={gems} />
            <RedGemIcon className="w-3.5 h-3.5" />
          </span>
          <span className="alteria-subcard-textured px-2.5 py-1 inline-flex items-center gap-1.5 text-[#7dd3fc] font-bold">
            <AnimatedCurrencyValue value={alterbits} />
            <DigiBitsIcon className="w-3.5 h-3.5" />
          </span>
          <span className="alteria-subcard-textured px-2.5 py-1 inline-flex items-center gap-1.5 text-[#c4b5fd] font-bold">
            <AnimatedCurrencyValue value={pixobytes} />
            <PixobyteIcon size={14} />
          </span>
        </div>
      </div>

      {/* Sub-navigation Tabs (5 Sections) */}
      <div
        role="tablist"
        aria-label="Profile Sections"
        className="grid grid-cols-5 gap-1 sm:gap-1.5 shrink-0"
      >
        {PROFILE_VIEWS.map(({ id, label, icon: Icon }) => {
          const active = activeView === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`hub-profile-tab-${id}`}
              onClick={() => handleSelectView(id)}
              className={`hub-press-btn ${
                compactLandscape
                  ? 'min-h-[34px] text-[9.5px]'
                  : 'min-h-[40px] text-[10px] sm:text-xs'
              } rounded-[9px] border font-pixel flex items-center justify-center gap-1 sm:gap-1.5 px-1 sm:px-2 cursor-pointer transition-colors ${
                active
                  ? 'alteria-slot-active-cyan text-[#f0f9ff]'
                  : 'alteria-subcard-textured text-[#96b7d8] hover:text-[#ecf6ff] hover:border-[#38bdf8]/65'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{label}</span>
              {id === 'achievements' && readyAchievementsCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-[5px] bg-[#047857] border border-[#6ee7b7]/65 text-[#ecfdf5] text-[9px] font-mono-num font-bold leading-none shrink-0">
                  {readyAchievementsCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Sub-View */}
      <div
        key={`${activeView}-${slideDir}`}
        className={`flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden alteria-card-textured ${
          compactLandscape ? 'p-2' : 'p-3 sm:p-4'
        } ${slideDir === 'right' ? 'hub-subview-right' : 'hub-subview-left'}`}
      >
        {activeView === 'overview' && (
          <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-y-auto no-scrollbar">
            {/* Level XP */}
            <div className="alteria-card-textured alteria-card-textured--gold p-3 flex flex-col gap-1.5 shrink-0">
              <div className="flex items-center justify-between text-xs">
                <span className="font-pixel text-[11px] text-[#fde68a]">
                  Explorer Level {formatHudNumber(level)}
                </span>
                <span className="font-mono-num tabular-nums text-[11px] text-[#fef3c7]">
                  {formatHudNumber(xp)} / {formatHudNumber(nextXp)} XP
                </span>
              </div>
              <SegmentedExperienceBar
                kind="player_xp"
                targetPct={xpPct}
                durationMs={700}
                compact={compactLandscape}
              />
            </div>

            {/* Mastery Quick Summary (opens dedicated Masteries tab) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleSelectView('masteries')}
                className="hub-press-btn text-left alteria-card-textured alteria-card-textured--emerald hover:border-[#34d399] p-2.5 sm:p-3 flex flex-col gap-1.5 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <MasteryCoinMedallionIcon kind="crop_xp" size="sm" />
                    <span className="text-[11px] sm:text-xs font-bold text-[#6ee7b7] truncate">
                      Crop Mastery
                    </span>
                  </div>
                  <span className="font-mono-num text-[11px] sm:text-xs font-bold text-[#a7f3d0]">
                    Lv.{formatHudNumber(cropMasteryLevel)}
                  </span>
                </div>
                <SegmentedExperienceBar
                  kind="crop_xp"
                  targetPct={cropPct}
                  durationMs={700}
                  compact={true}
                />
                <div className="flex items-center justify-between text-[10px] font-mono-num text-[#96b7d8]">
                  <span>
                    {formatHudNumber(cropMasteryXp)} / {formatHudNumber(cropNextXp)} XP
                  </span>
                  <span className="text-[#6ee7b7]">
                    {unlockedCropCount}/{CROP_SPECS.length} crops →
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectView('masteries')}
                className="hub-press-btn text-left alteria-card-textured hover:border-[#38bdf8] p-2.5 sm:p-3 flex flex-col gap-1.5 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <MasteryCoinMedallionIcon kind="farmablock_xp" size="sm" />
                    <span className="text-[11px] sm:text-xs font-bold text-[#7dd3fc] truncate">
                      Farmablock Mastery
                    </span>
                  </div>
                  <span className="font-mono-num text-[11px] sm:text-xs font-bold text-[#bae6fd]">
                    Lv.{formatHudNumber(farmablockMasteryLevel)}
                  </span>
                </div>
                <SegmentedExperienceBar
                  kind="farmablock_xp"
                  targetPct={farmPct}
                  durationMs={700}
                  compact={true}
                />
                <div className="flex items-center justify-between text-[10px] font-mono-num text-[#96b7d8]">
                  <span>
                    {formatHudNumber(farmablockMasteryXp)} / {formatHudNumber(farmNextXp)} XP
                  </span>
                  <span className="text-[#7dd3fc]">View track →</span>
                </div>
              </button>
            </div>

            {/* Solo Lifetime Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
              {[
                { label: 'Blocks Broken', value: stats.blocksBroken ?? 0 },
                { label: 'Blocks Placed', value: stats.blocksPlaced ?? 0 },
                { label: 'Crops Harvested', value: stats.treesHarvested ?? 0 },
                { label: 'Store Purchases', value: stats.storePurchases ?? 0 },
              ].map((metric) => (
                <div
                  key={metric.label}
                  className="alteria-subcard-textured p-2.5 flex flex-col gap-0.5"
                >
                  <span className="text-[10px] sm:text-[11px] text-[#96b7d8] truncate">
                    {metric.label}
                  </span>
                  <span className="font-mono-num tabular-nums text-sm sm:text-lg font-bold text-[#ecf6ff]">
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
            className="flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto no-scrollbar"
          >
            {/* Active Mastery Progress Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 shrink-0">
              {/* Crop Mastery Detail Card */}
              <div className="alteria-card-textured alteria-card-textured--emerald p-3.5 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <MasteryCoinMedallionIcon kind="crop_xp" size="md" />
                    <div className="min-w-0">
                      <div className="font-pixel text-xs text-[#6ee7b7]">Crop Mastery</div>
                      <div className="text-[11px] text-[#a7d7c5]">
                        Earned by harvesting crops on tilled plots &amp; Seed Pots.
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono-num text-sm font-bold text-[#a7f3d0]">
                      Lv.{formatHudNumber(cropMasteryLevel)}
                    </div>
                    <div className="font-mono-num text-[10px] text-[#6ee7b7]">
                      {unlockedCropCount}/{CROP_SPECS.length} Unlocked
                    </div>
                  </div>
                </div>
                <SegmentedExperienceBar
                  kind="crop_xp"
                  targetPct={cropPct}
                  durationMs={700}
                  compact={compactLandscape}
                />
                <div className="flex items-center justify-between text-[11px] font-mono-num text-[#cbe4fa]">
                  <span>
                    {formatHudNumber(cropMasteryXp)} / {formatHudNumber(cropNextXp)} XP ({cropPct}%)
                  </span>
                  <span className="text-emerald-300">
                    {formatHudNumber(Math.max(0, cropNextXp - cropMasteryXp))} XP to Lv.
                    {formatHudNumber(cropMasteryLevel + 1)}
                  </span>
                </div>
              </div>

              {/* Farmablock Mastery Detail Card */}
              <div className="alteria-card-textured p-3.5 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <MasteryCoinMedallionIcon kind="farmablock_xp" size="md" />
                    <div className="min-w-0">
                      <div className="font-pixel text-xs text-[#7dd3fc]">Farmablock Mastery</div>
                      <div className="text-[11px] text-[#a6cbe8]">
                        Earned by breaking Fuelcells, Matteragen yields &amp; farmablocks.
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono-num text-sm font-bold text-[#bae6fd]">
                      Lv.{formatHudNumber(farmablockMasteryLevel)}
                    </div>
                    <div className="font-mono-num text-[10px] text-[#7dd3fc]">
                      Tier {Math.min(5, Math.max(1, Math.ceil(farmablockMasteryLevel / 2)))} Rank
                    </div>
                  </div>
                </div>
                <SegmentedExperienceBar
                  kind="farmablock_xp"
                  targetPct={farmPct}
                  durationMs={700}
                  compact={compactLandscape}
                />
                <div className="flex items-center justify-between text-[11px] font-mono-num text-[#cbe4fa]">
                  <span>
                    {formatHudNumber(farmablockMasteryXp)} / {formatHudNumber(farmNextXp)} XP (
                    {farmPct}%)
                  </span>
                  <span className="text-sky-300">
                    {formatHudNumber(Math.max(0, farmNextXp - farmablockMasteryXp))} XP to Lv.
                    {formatHudNumber(farmablockMasteryLevel + 1)}
                  </span>
                </div>
              </div>
            </div>

            {/* Crop Mastery Seed Unlock Roadmap (Live from CROP_SPECS) */}
            <div className="alteria-subcard-textured p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-pixel text-[11px] text-[#a7f3d0]">
                  Farmer&apos;s Market Crop Unlock Roadmap
                </span>
                <span className="font-mono-num text-[10px] text-[#96b7d8]">
                  {unlockedCropCount} of {CROP_SPECS.length} botanical crops available
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5">
                {cropUnlockRoadmap.map(({ spec, requiredLevel, unlocked }) => (
                  <div
                    key={spec.seedId}
                    className={`rounded-[8px] border px-2 py-1.5 flex items-center gap-2 ${
                      unlocked
                        ? 'alteria-slot-equipped'
                        : 'border-[#36628f]/40 bg-[#040d1f]/80 opacity-80'
                    }`}
                  >
                    <img
                      src={getItemIconUrl(spec.cropItemId)}
                      alt={spec.name}
                      className="w-6 h-6 pixelated shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold text-[#f0f9ff] truncate">
                        {spec.name}
                      </div>
                      <div className="text-[9.5px] font-mono-num text-[#96b7d8] flex items-center justify-between gap-1">
                        <span>Lv.{requiredLevel}</span>
                        <span className={unlocked ? 'text-emerald-300' : 'text-amber-300'}>
                          {unlocked ? 'Unlocked' : 'Locked'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Matteragen & Farmablock Tier Reference */}
            <div className="alteria-subcard-textured p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-pixel text-[11px] text-[#7dd3fc]">
                  Farmablock &amp; Matteragen Progression
                </span>
                <span className="font-mono-num text-[10px] text-[#96b7d8]">
                  Available in World &amp; Construction
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {[
                  { tier: 1, name: 'Botanical', itemId: ITEM_IDS.MATTERAGEN_BOTANICAL, fuel: 'Basic' },
                  { tier: 2, name: 'Geomineral', itemId: ITEM_IDS.MATTERAGEN_GEOMINERAL, fuel: 'Refined' },
                  { tier: 3, name: 'Luminescent', itemId: ITEM_IDS.MATTERAGEN_LUMINESCENT, fuel: 'High' },
                  { tier: 4, name: 'Arcane', itemId: ITEM_IDS.MATTERAGEN_ARCANE, fuel: 'Prime' },
                  { tier: 5, name: 'Cosmic', itemId: ITEM_IDS.MATTERAGEN_COSMIC, fuel: 'Apex' },
                ].map((m) => (
                  <div
                    key={m.tier}
                    className="rounded-[8px] border border-sky-400/35 bg-[#061830]/85 px-2 py-1.5 flex items-center gap-2"
                  >
                    <img
                      src={getItemIconUrl(m.itemId)}
                      alt={m.name}
                      className="w-6 h-6 pixelated shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-bold text-[#e0f2fe] truncate">
                        {m.name}
                      </div>
                      <div className="text-[9.5px] font-mono-num text-[#7dd3fc]">
                        Tier {m.tier} · {m.fuel}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeView === 'wardrobe' && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <ProfileGearQuickView
              role={role}
              isPortrait={isPortrait}
              compactSideView={false}
              singleFrame={true}
              compactLandscape={compactLandscape}
              assignPageSize={wardrobeAssignPageSize}
              equipped={equipped}
              inventory={inventory}
              onEquipWearable={(itemId) => {
                onUiClick();
                setAvatarPulseSeq((s) => s + 1);
                onEquipWearable(itemId);
              }}
            />
          </div>
        )}

        {activeView === 'achievements' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1.5 border-b border-[#36628f]/35 shrink-0">
              <div className="min-w-0">
                <h2 className="font-pixel text-xs sm:text-sm text-[#ecf6ff]">
                  Achievements &amp; Milestones
                </h2>
                <p className="text-[10.5px] text-[#96b7d8]">
                  {claimedAchievements.length} of {soloAchievements.length} claimed
                  {readyAchievementsCount > 0 ? ` · ${readyAchievementsCount} ready` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {HUB_ACHIEVEMENT_FILTER_ORDER.map((f) => {
                  const active = achFilter === f;
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => handleSelectAchFilter(f)}
                      className={`hub-press-btn min-h-[32px] px-2.5 py-1 rounded-[7px] border font-pixel text-[10px] whitespace-nowrap cursor-pointer ${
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
            </div>

            <div
              key={`${achFilter}-${achPaginated.page}-${achSlideDir}`}
              className={`flex-1 min-h-0 flex flex-col gap-2 overflow-y-auto no-scrollbar ${
                achSlideDir === 'right' ? 'hub-subview-right' : 'hub-subview-left'
              }`}
            >
              {achPaginated.pageItems.length === 0 ? (
                <div className="alteria-subcard-textured p-5 text-center text-xs text-[#96b7d8]">
                  No achievements in {ACHIEVEMENT_FILTER_LABELS[achFilter]} yet.
                </div>
              ) : (
                achPaginated.pageItems.map(({ def, progress, pct, claimed, ready }) => (
                  <div
                    key={def.id}
                    className={`rounded-[10px] border px-3 py-2 flex flex-col gap-1.5 ${
                      claimedAnimId === def.id ? 'hub-reward-pop' : ''
                    } ${
                      ready
                        ? 'alteria-card-textured alteria-card-textured--emerald'
                        : 'alteria-subcard-textured'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-bold text-[#f8fafc] truncate">
                          {def.name}
                        </div>
                        <div className="text-[10.5px] text-[#96b7d8] font-mono-num flex items-center gap-1.5 flex-wrap">
                          <span>
                            {formatHudNumber(progress)} / {formatHudNumber(def.target)}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[#fca5a5] font-bold">
                            +{formatHudNumber(def.gemReward)}
                            <RedGemIcon className="w-3 h-3" />
                          </span>
                          <span className="text-[#fde68a]">+{formatHudNumber(def.xpReward)} XP</span>
                        </div>
                      </div>
                      {claimed ? (
                        <span className="inline-flex items-center gap-1 text-xs font-pixel text-[#6ee7b7] shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Claimed</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!ready}
                          onClick={() => {
                            onUiClick();
                            setClaimedAnimId(def.id);
                            onClaimAchievement(def.id);
                          }}
                          className="hub-press-btn pixel-btn pixel-btn-emerald min-h-[34px] !px-3 disabled:opacity-35 text-[11px] shrink-0"
                        >
                          Claim
                        </button>
                      )}
                    </div>
                    <div className="h-2 w-full rounded-[4px] bg-[#030814] border border-[#284a70]/55 overflow-hidden">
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
              <div className="shrink-0 flex items-center justify-between gap-2 pt-1.5 border-t border-[#36628f]/35">
                <button
                  type="button"
                  disabled={!achPaginated.hasPrev}
                  onClick={() => handleChangeAchPage(achPaginated.page - 1)}
                  className="alteria-utility-btn min-h-[32px] px-2.5 text-[11px] flex items-center gap-1 disabled:opacity-35"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>
                <span className="font-mono-num text-[11px] text-[#96b7d8]">
                  Page {achPaginated.page} of {achPaginated.totalPages}
                </span>
                <button
                  type="button"
                  disabled={!achPaginated.hasNext}
                  onClick={() => handleChangeAchPage(achPaginated.page + 1)}
                  className="alteria-utility-btn min-h-[32px] px-2.5 text-[11px] flex items-center gap-1 disabled:opacity-35"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </>
        )}

        {activeView === 'settings' && (
          <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-y-auto no-scrollbar">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 shrink-0">
              <AnimatedToggleRow
                testId="hub-toggle-sound"
                label="Sound Effects"
                description="In-world and menu SFX"
                checked={!muted}
                compact={compactLandscape || compactWidth}
                icon={muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                onToggle={onToggleMute}
              />
              <AnimatedToggleRow
                testId="hub-toggle-haptics"
                label="Haptics"
                description="Vibration feedback"
                checked={hapticsEnabled}
                compact={compactLandscape || compactWidth}
                icon={<Vibrate className="w-4 h-4" />}
                onToggle={onToggleHaptics}
              />
              <AnimatedToggleRow
                testId="hub-toggle-touch"
                label="Touch Controls"
                description="On-screen joystick & buttons"
                checked={touchEnabled}
                compact={compactLandscape || compactWidth}
                icon={<Gamepad2 className="w-4 h-4" />}
                onToggle={onToggleTouch}
              />
              {onToggleShowFpsHz && (
                <AnimatedToggleRow
                  testId="hub-toggle-fps-hz"
                  label="FPS & Hz Display"
                  description="Live frame rate and panel Hz in HUD"
                  checked={showFpsHz}
                  compact={compactLandscape || compactWidth}
                  icon={<Activity className="w-4 h-4" />}
                  onToggle={onToggleShowFpsHz}
                />
              )}
            </div>

            {onToggleDeveloperMode && (
              <div className="alteria-card-textured alteria-card-textured--gold p-3 flex flex-col gap-2.5 shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[#f5b942] shrink-0" />
                    <span className="font-pixel text-[11px] text-[#fef08a]">
                      Developer &amp; Admin Tools
                    </span>
                  </div>
                  <span className="alteria-qty-tag px-2 py-0.5 !border-[#f5b942]/65 font-mono-num text-[10px] font-bold uppercase text-[#fde68a]">
                    {developerModeEnabled ? 'ENABLED' : 'OFF'}
                  </span>
                </div>
                <AnimatedToggleRow
                  testId="hub-toggle-developer-tools"
                  label="Developer Tool Panel"
                  description="Unlock Admin Power Tools, Item Spawner & SysEdit"
                  checked={developerModeEnabled}
                  compact={compactLandscape || compactWidth}
                  icon={<Wrench className="w-4 h-4" />}
                  onToggle={() => {
                    onUiClick();
                    onToggleDeveloperMode();
                  }}
                />
                {developerModeEnabled && onOpenDeveloperTools && (
                  <button
                    type="button"
                    data-testid="hub-open-dev-tools-btn"
                    onClick={() => {
                      onUiClick();
                      onOpenDeveloperTools();
                    }}
                    className="hub-press-btn pixel-btn pixel-btn-gold min-h-[42px] px-3.5 py-2 text-xs flex items-center justify-center gap-2"
                  >
                    <Shield className="w-4 h-4 shrink-0 text-[#fef08a]" />
                    <span>Open Admin Power Tools</span>
                  </button>
                )}
              </div>
            )}

            <div className="alteria-subcard-textured p-3 flex flex-col gap-2.5 shrink-0">
              <div className="font-pixel text-[11px] text-[#bae6fd]">Local Save Backup</div>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="hub-profile-export-btn"
                  disabled={busy}
                  onClick={async () => {
                    onUiClick();
                    setBackupError(null);
                    setBackupNotice(null);
                    await onExportBackup();
                    setBackupNotice('Exported solo backup JSON.');
                  }}
                  className="hub-press-btn alteria-utility-btn min-h-[40px] px-3 py-2 text-xs flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4 text-[#7dd3fc]" />
                  <span>Export Backup JSON</span>
                </button>
                <button
                  type="button"
                  data-testid="hub-profile-import-btn"
                  disabled={busy}
                  onClick={() => {
                    onUiClick();
                    fileInputRef.current?.click();
                  }}
                  className="hub-press-btn alteria-utility-btn min-h-[40px] px-3 py-2 text-xs flex items-center justify-center gap-2"
                >
                  <Upload className="w-4 h-4 text-[#6ee7b7]" />
                  <span>Import Backup JSON</span>
                </button>
              </div>
              {pendingPreview && (
                <div className="rounded-[9px] border border-[#38bdf8]/60 bg-[#081b38]/92 p-2.5 flex flex-col gap-2 text-[11px]">
                  <span className="font-pixel text-[#7dd3fc]">
                    Restore {pendingPreview.explorerName} · {pendingPreview.worldName} (Lv.{pendingPreview.level})?
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleConfirmRestore}
                      disabled={busy}
                      className="pixel-btn pixel-btn-primary flex-1 !py-1.5 !text-[10.5px]"
                    >
                      Confirm Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingBackupJson(null);
                        setPendingPreview(null);
                      }}
                      className="alteria-utility-btn px-3 py-1.5 text-[10.5px]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
              {backupNotice && (
                <div className="text-[11px] text-[#6ee7b7]">{backupNotice}</div>
              )}
              {backupError && <div className="text-[11px] text-[#fca5a5]">{backupError}</div>}
            </div>

            <div className="alteria-card-textured alteria-card-textured--ruby p-3 flex flex-col gap-2 shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-pixel text-[11px] text-[#fca5a5]">Reset Everything</div>
                  <p className="text-[10.5px] text-[#e2b4b4]">
                    Erases your local profile and world permanently and returns to First-Run Setup.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {confirmResetAll && (
                    <button
                      type="button"
                      onClick={() => setConfirmResetAll(false)}
                      className="alteria-utility-btn px-3 py-1.5 text-[11px]"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="hub-reset-everything-btn"
                    disabled={busy}
                    onClick={handleResetEverything}
                    className={`hub-press-btn min-h-[38px] px-3 py-1.5 rounded-[8px] border font-pixel text-[11px] flex items-center gap-1.5 cursor-pointer ${
                      confirmResetAll
                        ? 'bg-[#991b1b] border-[#f87171] text-[#fef2f2]'
                        : 'bg-[#3b0b12]/90 border-[#f87171]/60 text-[#fca5a5]'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{confirmResetAll ? 'Confirm Wipe Save' : 'Reset Everything'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
