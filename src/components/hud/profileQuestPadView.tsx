import React, { useState } from 'react';
import { CheckCircle2, Compass, Sparkles, Timer } from 'lucide-react';
import { formatHudNumber } from '../../game/format.ts';
import { RedGemIcon } from '../RedGemIcon.tsx';

export type QuestCategory = 'daily' | 'world' | 'mastery';
export type QuestStatus = 'active' | 'ready' | 'claimed';

export interface QuestEntry {
  id: string;
  title: string;
  description: string;
  category: QuestCategory;
  progress: number;
  goal: number;
  rewardLabel: string;
  rewardGems?: number;
  rewardXp?: number;
  status: QuestStatus;
}

export const DEFAULT_QUEST_ENTRIES: ReadonlyArray<QuestEntry> = [
  {
    id: 'daily-harvest-cycle',
    title: 'Morning Harvest',
    description: 'Harvest mature crops or break farmablocks in your world.',
    category: 'daily',
    progress: 12,
    goal: 15,
    rewardLabel: '120 XP',
    rewardGems: 25,
    rewardXp: 120,
    status: 'active',
  },
  {
    id: 'daily-builder-block',
    title: 'Architect Touch',
    description: 'Place decorative or structural blocks to expand your build.',
    category: 'daily',
    progress: 20,
    goal: 20,
    rewardLabel: '150 XP',
    rewardGems: 30,
    rewardXp: 150,
    status: 'ready',
  },
  {
    id: 'world-explorer-stride',
    title: 'Realm Explorer',
    description: 'Travel across new platforms and inspect world landmarks.',
    category: 'world',
    progress: 3,
    goal: 5,
    rewardLabel: '200 XP',
    rewardGems: 40,
    rewardXp: 200,
    status: 'active',
  },
  {
    id: 'mastery-crop-pulse',
    title: 'Botanist Trial',
    description: 'Earn Crop Mastery XP through steady planting and harvesting.',
    category: 'mastery',
    progress: 60,
    goal: 100,
    rewardLabel: '250 XP',
    rewardGems: 50,
    rewardXp: 250,
    status: 'active',
  },
];

const CATEGORY_META: Record<QuestCategory, { label: string; badgeClass: string }> = {
  daily: {
    label: 'Daily',
    badgeClass: 'bg-[#082442] border-[#38bdf8]/60 text-[#bae6fd]',
  },
  world: {
    label: 'World',
    badgeClass: 'bg-[#21103a] border-[#c084fc]/60 text-[#e9d5ff]',
  },
  mastery: {
    label: 'Mastery',
    badgeClass: 'bg-[#062b22] border-[#34d399]/60 text-[#a7f3d0]',
  },
};

export interface ProfileQuestPadViewProps {
  isAdmin: boolean;
  quests?: ReadonlyArray<QuestEntry>;
  onClaimQuest?: (questId: string) => void;
}

export const ProfileQuestPadView: React.FC<ProfileQuestPadViewProps> = ({
  isAdmin,
  quests = DEFAULT_QUEST_ENTRIES,
  onClaimQuest,
}) => {
  const [filter, setFilter] = useState<'all' | QuestCategory>('all');
  const [localClaimedIds, setLocalClaimedIds] = useState<string[]>([]);

  const visibleQuests = quests.filter((q) => filter === 'all' || q.category === filter);
  const completedCount = quests.filter(
    (q) => q.status === 'claimed' || localClaimedIds.includes(q.id)
  ).length;
  const readyCount = quests.filter(
    (q) => q.status === 'ready' && !localClaimedIds.includes(q.id)
  ).length;

  const handleClaim = (questId: string) => {
    setLocalClaimedIds((prev) => (prev.includes(questId) ? prev : [...prev, questId]));
    onClaimQuest?.(questId);
  };

  return (
    <div
      data-testid="profile-quest-pad-panel"
      className="flex flex-col gap-2 min-h-0 flex-1 overflow-y-auto pr-0.5 pb-1 hud-subview-enter"
    >
      {/* Compact Header Summary Card */}
      <div
        className={`rounded-[9px] border px-2.5 py-2 flex items-center justify-between gap-2 shrink-0 ${
          isAdmin
            ? 'bg-gradient-to-r from-[#241307]/95 to-[#170b05]/95 border-[#f5b942]/45'
            : 'bg-gradient-to-r from-[#09203d]/95 to-[#061529]/95 border-[#38bdf8]/40'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-7 h-7 rounded-[7px] border flex items-center justify-center shrink-0 ${
              isAdmin
                ? 'bg-[#362008] border-[#f5b942]/60 text-[#fde047]'
                : 'bg-[#0b2f54] border-[#38bdf8]/60 text-[#7dd3fc]'
            }`}
          >
            <Compass className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-[11.5px] font-extrabold text-[#f8fafc] leading-tight truncate">
              Quest Pad
            </div>
            <div className="text-[9.5px] text-[#96b7d8] flex items-center gap-1 leading-tight">
              <Timer className="w-2.5 h-2.5 shrink-0" />
              <span>Daily Board · Resets in 24h</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {readyCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-[5px] bg-[#064e3b] border border-[#34d399]/75 text-[9.5px] font-mono-num font-bold text-[#a7f3d0] leading-none">
              {readyCount} Ready
            </span>
          )}
          <span className="text-[10px] font-mono-num tabular-nums font-bold text-[#bae6fd] leading-none">
            {completedCount}/{quests.length}
          </span>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="flex items-center gap-1 shrink-0 overflow-x-auto no-scrollbar">
        {(['all', 'daily', 'world', 'mastery'] as const).map((cat) => {
          const active = filter === cat;
          return (
            <button
              key={cat}
              type="button"
              data-testid={`quest-filter-${cat}`}
              aria-pressed={active}
              onClick={() => setFilter(cat)}
              className={`min-h-[26px] px-2 rounded-[6px] border text-[9.5px] font-bold uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? isAdmin
                    ? 'bg-[#3f1c20] border-[#f5b942] text-[#fef08a]'
                    : 'bg-[#0d355a] border-[#38bdf8] text-[#f0f9ff]'
                  : 'bg-[#061224]/80 border-[#1e3a5f] text-[#8ab4db] hover:text-[#ecf6ff] hover:border-[#38bdf8]/50'
              }`}
            >
              {cat === 'all' ? 'All' : CATEGORY_META[cat].label}
            </button>
          );
        })}
      </div>

      {/* Quest Cards List */}
      <div className="flex flex-col gap-1.5">
        {visibleQuests.map((quest) => {
          const isClaimed = quest.status === 'claimed' || localClaimedIds.includes(quest.id);
          const isReady = !isClaimed && (quest.status === 'ready' || quest.progress >= quest.goal);
          const safeGoal = Math.max(1, quest.goal);
          const clampedProgress = Math.min(safeGoal, Math.max(0, quest.progress));
          const pct = Math.round((clampedProgress / safeGoal) * 100);
          const catMeta = CATEGORY_META[quest.category];

          return (
            <div
              key={quest.id}
              data-testid={`quest-card-${quest.id}`}
              className={`rounded-[9px] border px-2.5 py-2 flex flex-col gap-1.5 transition-colors ${
                isReady
                  ? 'bg-[#092720]/92 border-[#34d399]/75 shadow-[0_0_12px_rgba(52,211,153,0.16)]'
                  : isClaimed
                    ? 'bg-[#071525]/70 border-[#1e3a5f]/50 opacity-80'
                    : isAdmin
                      ? 'bg-[#1a0b12]/90 border-[#6b3c28]/60'
                      : 'bg-[#07162a]/90 border-[#1e4268]/70'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11.5px] font-bold text-[#f8fafc] leading-tight truncate">
                      {quest.title}
                    </span>
                    <span
                      className={`px-1 py-0.2 rounded-[4px] border text-[8px] font-bold uppercase tracking-wider leading-tight shrink-0 ${catMeta.badgeClass}`}
                    >
                      {catMeta.label}
                    </span>
                  </div>
                  <p className="text-[9.5px] text-[#96b7d8] leading-snug mt-0.5 line-clamp-2">
                    {quest.description}
                  </p>
                </div>

                {isClaimed ? (
                  <span className="inline-flex items-center gap-1 text-[9.5px] font-bold text-[#6ee7b7] shrink-0 pt-0.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Done</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!isReady}
                    data-testid={`quest-claim-${quest.id}`}
                    onClick={() => handleClaim(quest.id)}
                    className="px-2.5 py-1 rounded-[6px] border border-[#34d399]/75 bg-[#065f46] hover:bg-[#047857] disabled:opacity-35 disabled:cursor-not-allowed text-[9.5px] font-bold text-[#ecfdf5] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    Claim
                  </button>
                )}
              </div>

              {/* Progress Metadata & Reward Line */}
              <div className="flex items-center justify-between gap-2 text-[9.5px] font-mono-num tabular-nums">
                <span className="text-[#cbd5e1]">
                  {formatHudNumber(clampedProgress)}/{formatHudNumber(safeGoal)} ({pct}%)
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {quest.rewardGems ? (
                    <span className="inline-flex items-center gap-0.5 font-bold text-[#fca5a5]">
                      <span>+{formatHudNumber(quest.rewardGems)}</span>
                      <RedGemIcon className="w-2.5 h-2.5 shrink-0" />
                    </span>
                  ) : null}
                  {quest.rewardXp ? (
                    <span className="inline-flex items-center gap-0.5 font-bold text-[#fde68a]">
                      <Sparkles className="w-2.5 h-2.5 shrink-0" />
                      <span>+{formatHudNumber(quest.rewardXp)} XP</span>
                    </span>
                  ) : null}
                </div>
              </div>

              {/* Quest Progress Bar */}
              <div className="h-[4px] w-full rounded-full bg-black/50 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isClaimed || isReady
                      ? 'bg-[#34d399]'
                      : isAdmin
                        ? 'bg-[#f5b942]/85'
                        : 'bg-[#38bdf8]/85'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
