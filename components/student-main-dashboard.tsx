"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FlaskConical,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  WandSparkles,
} from "lucide-react";
import { generateDailyQuests, type QuestPack } from "@/lib/lexicon-engine";
import {
  getStudentProfile,
  listStudentProfiles,
  patchStudentProfile,
  type StudentProfile,
} from "@/lib/student-profile";
import {
  claimGuildMissionReward,
  getActiveGuildMissionForUser,
  submitGuildContribution,
  type GuildMission,
} from "@/lib/guild-mission-storage";
import {
  clearTodayQuestPack,
  readTodayQuestPack,
  todaySeed,
  writeTodayQuestPack,
} from "@/lib/student-quest-storage";
import { AiTrustPanel } from "@/components/ai-trust-panel";

interface StudentMainDashboardProps {
  profile: StudentProfile;
  onProfileUpdated: (next: StudentProfile) => void;
}

interface QuestApiResponse {
  source: "vertex" | "local-fallback";
  generatedAt: string;
  fallbackReason?: string | null;
  pack: QuestPack;
}

const SHOP_KEY_PREFIX = "lexicon.student.shop";

function shopKey(userId: string) {
  return `${SHOP_KEY_PREFIX}.${userId}`;
}

type ShopInventory = {
  counts: Record<string, number>;
};

const classItemCatalog: Record<
  StudentProfile["learnerClass"],
  Array<{ id: string; name: string; description: string; enhanceCost: number; powerPerLevel: number }>
> = {
  "Syntax Mage": [
    { id: "syntax-rune-quill", name: "Rune Quill", description: "Sentence pattern tracing tool.", enhanceCost: 36, powerPerLevel: 16 },
    { id: "syntax-frame-lens", name: "Frame Lens", description: "Clause structure analyzer.", enhanceCost: 42, powerPerLevel: 18 },
    { id: "syntax-glyph-cards", name: "Glyph Cards", description: "Grammar form memory deck.", enhanceCost: 28, powerPerLevel: 14 },
    { id: "syntax-proof-seal", name: "Proof Seal", description: "Error prevention charm.", enhanceCost: 33, powerPerLevel: 15 },
    { id: "syntax-parse-orb", name: "Parse Orb", description: "Complex sentence breakdown aid.", enhanceCost: 47, powerPerLevel: 20 },
  ],
  "Verbal Knight": [
    { id: "verbal-echo-mic", name: "Echo Mic", description: "Speaking rhythm enhancer.", enhanceCost: 40, powerPerLevel: 17 },
    { id: "verbal-duel-script", name: "Duel Script", description: "Rapid response prompt pack.", enhanceCost: 32, powerPerLevel: 14 },
    { id: "verbal-breath-core", name: "Breath Core", description: "Fluency pacing trainer.", enhanceCost: 35, powerPerLevel: 15 },
    { id: "verbal-stage-pin", name: "Stage Pin", description: "Confidence boost token.", enhanceCost: 45, powerPerLevel: 19 },
    { id: "verbal-voice-crystal", name: "Voice Crystal", description: "Pronunciation focus module.", enhanceCost: 50, powerPerLevel: 21 },
  ],
  "Etymology Sage": [
    { id: "etymo-root-index", name: "Root Index", description: "Word-origin reference tablet.", enhanceCost: 34, powerPerLevel: 15 },
    { id: "etymo-origin-map", name: "Origin Map", description: "Etymology relation tracker.", enhanceCost: 41, powerPerLevel: 18 },
    { id: "etymo-affix-kit", name: "Affix Kit", description: "Prefix/suffix practice set.", enhanceCost: 30, powerPerLevel: 14 },
    { id: "etymo-meaning-seal", name: "Meaning Seal", description: "Context retention marker.", enhanceCost: 38, powerPerLevel: 16 },
    { id: "etymo-lexicon-core", name: "Lexicon Core", description: "Advanced vocabulary forge.", enhanceCost: 52, powerPerLevel: 22 },
  ],
  Inquisitor: [
    { id: "inq-nuance-blade", name: "Nuance Blade", description: "Fine meaning distinction trainer.", enhanceCost: 39, powerPerLevel: 16 },
    { id: "inq-spell-scope", name: "Spell Scope", description: "Precision spelling monitor.", enhanceCost: 33, powerPerLevel: 14 },
    { id: "inq-proof-lattice", name: "Proof Lattice", description: "Self-editing workflow grid.", enhanceCost: 43, powerPerLevel: 18 },
    { id: "inq-detail-token", name: "Detail Token", description: "Error attention anchor.", enhanceCost: 29, powerPerLevel: 13 },
    { id: "inq-precision-core", name: "Precision Core", description: "High-accuracy practice unit.", enhanceCost: 54, powerPerLevel: 23 },
  ],
  "Creative Bard": [
    { id: "bard-story-lyre", name: "Story Lyre", description: "Creative writing catalyst.", enhanceCost: 37, powerPerLevel: 16 },
    { id: "bard-imagine-scroll", name: "Imagine Scroll", description: "Expression expansion guide.", enhanceCost: 31, powerPerLevel: 14 },
    { id: "bard-tone-feather", name: "Tone Feather", description: "Style variation enhancer.", enhanceCost: 35, powerPerLevel: 15 },
    { id: "bard-poem-ink", name: "Poem Ink", description: "Vocabulary color booster.", enhanceCost: 40, powerPerLevel: 17 },
    { id: "bard-epic-codex", name: "Epic Codex", description: "Long-form composition support.", enhanceCost: 53, powerPerLevel: 22 },
  ],
  Chronomancer: [
    { id: "chrono-routine-clock", name: "Routine Clock", description: "Scheduled study stabilizer.", enhanceCost: 33, powerPerLevel: 15 },
    { id: "chrono-focus-ring", name: "Focus Ring", description: "Timed sprint concentration aid.", enhanceCost: 29, powerPerLevel: 13 },
    { id: "chrono-review-slate", name: "Review Slate", description: "Daily recap organizer.", enhanceCost: 36, powerPerLevel: 16 },
    { id: "chrono-streak-band", name: "Streak Band", description: "Habit continuity tracker.", enhanceCost: 44, powerPerLevel: 19 },
    { id: "chrono-time-core", name: "Time Core", description: "Advanced routine optimizer.", enhanceCost: 51, powerPerLevel: 22 },
  ],
  Ranger: [
    { id: "ranger-endure-bow", name: "Endure Bow", description: "Long-session stamina aid.", enhanceCost: 38, powerPerLevel: 16 },
    { id: "ranger-raid-boots", name: "Raid Boots", description: "Consistent completion enhancer.", enhanceCost: 34, powerPerLevel: 14 },
    { id: "ranger-focus-quiver", name: "Focus Quiver", description: "Sustained attention module.", enhanceCost: 41, powerPerLevel: 17 },
    { id: "ranger-depth-cloak", name: "Depth Cloak", description: "Deep-reading protection.", enhanceCost: 46, powerPerLevel: 19 },
    { id: "ranger-vanguard-emblem", name: "Vanguard Emblem", description: "High-endurance mastery item.", enhanceCost: 55, powerPerLevel: 23 },
  ],
  "Foundation Alchemist": [
    { id: "alch-base-vial", name: "Base Vial", description: "Fundamental grammar mixer.", enhanceCost: 30, powerPerLevel: 13 },
    { id: "alch-formula-sheet", name: "Formula Sheet", description: "Sentence form reference.", enhanceCost: 27, powerPerLevel: 12 },
    { id: "alch-pattern-kit", name: "Pattern Kit", description: "Core pattern drill set.", enhanceCost: 34, powerPerLevel: 14 },
    { id: "alch-rebuild-stone", name: "Rebuild Stone", description: "Mistake correction catalyst.", enhanceCost: 42, powerPerLevel: 18 },
    { id: "alch-master-retort", name: "Master Retort", description: "Foundation mastery amplifier.", enhanceCost: 49, powerPerLevel: 21 },
  ],
};

function readInventory(userId: string): ShopInventory {
  if (typeof window === "undefined") return { counts: {} };
  const raw = window.localStorage.getItem(shopKey(userId));
  if (!raw) return { counts: {} };
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed === "object" && parsed !== null && "counts" in parsed) {
      const counts = (parsed as { counts?: Record<string, unknown> }).counts ?? {};
      return {
        counts: Object.fromEntries(
          Object.entries(counts).map(([key, value]) => [key, Math.max(0, Number(value) || 0)]),
        ),
      };
    }
    const legacy = parsed as { revivePotion?: number; oracleLens?: number };
    return {
      counts: {
        "legacy-revive-potion": Math.max(0, Number(legacy.revivePotion) || 0),
        "legacy-oracle-lens": Math.max(0, Number(legacy.oracleLens) || 0),
      },
    };
  } catch {
    return { counts: {} };
  }
}

function writeInventory(userId: string, inventory: ShopInventory) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(shopKey(userId), JSON.stringify(inventory));
}

export function StudentMainDashboard({
  profile,
  onProfileUpdated,
}: StudentMainDashboardProps) {
  const router = useRouter();
  const [dailyQuest, setDailyQuest] = useState<QuestPack | null>(() => readTodayQuestPack(profile.userId));
  const [questSource, setQuestSource] = useState<"vertex" | "local-fallback">("local-fallback");
  const [questFallbackReason, setQuestFallbackReason] = useState<string | null>(null);
  const [isLoadingQuest, setIsLoadingQuest] = useState(false);
  const [questRefreshTick, setQuestRefreshTick] = useState(0);
  const [inventory, setInventory] = useState<ShopInventory>(() => readInventory(profile.userId));
  const [guildMission, setGuildMission] = useState<GuildMission | null>(null);
  const [contributionNote, setContributionNote] = useState("");
  const [contributionScore, setContributionScore] = useState(10);
  const [contributionStatus, setContributionStatus] = useState<string | null>(null);
  const [enhanceStatus, setEnhanceStatus] = useState<string | null>(null);

  useEffect(() => {
    const existing = readTodayQuestPack(profile.userId);
    const hasSubmittedQuest =
      existing?.quests.some((quest) => quest.submission !== null || quest.reviewStatus !== "not-submitted") ??
      false;

    if (existing && hasSubmittedQuest) {
      setDailyQuest(existing);
    }

    const load = async () => {
      if (hasSubmittedQuest) return;
      setDailyQuest(null);
      setIsLoadingQuest(true);
      const dateSeed = todaySeed();
      try {
        const response = await fetch("/api/quest", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-smartlearn-role": "student",
          },
          body: JSON.stringify({
            learnerClass: profile.learnerClass,
            itemLevel: profile.itemLevel,
            dateSeed,
          }),
        });
        if (!response.ok) {
          throw new Error("Quest API request failed.");
        }
        const data = (await response.json()) as QuestApiResponse;
        setDailyQuest(data.pack);
        setQuestSource(data.source);
        setQuestFallbackReason(data.fallbackReason ?? null);
        writeTodayQuestPack(profile.userId, data.pack);
      } catch {
        const fallback = generateDailyQuests(profile.learnerClass, profile.itemLevel, dateSeed);
        setDailyQuest(fallback);
        setQuestSource("local-fallback");
        setQuestFallbackReason("Quest API request failed before Oracle response.");
        writeTodayQuestPack(profile.userId, fallback);
      } finally {
        setIsLoadingQuest(false);
      }
    };

    load();
  }, [profile, questRefreshTick]);

  useEffect(() => {
    setGuildMission(getActiveGuildMissionForUser(profile.userId));
  }, [profile.userId, questRefreshTick]);

  const enhancementBonus = useMemo(() => {
    const equipped = classItemCatalog[profile.learnerClass] ?? [];
    return equipped.reduce(
      (sum, item) => sum + (inventory.counts[item.id] ?? 0) * item.powerPerLevel,
      0,
    );
  }, [profile.learnerClass, inventory.counts]);
  const combatPower = 1000 + enhancementBonus;

  const questProgress = useMemo(() => {
    const quests = dailyQuest?.quests ?? [];
    if (!quests.length) return { done: 0, total: 0, percent: 0 };
    const done = quests.filter((quest) => quest.reviewStatus === "approved").length;
    const percent = Math.round((done / quests.length) * 100);
    return { done, total: quests.length, percent };
  }, [dailyQuest]);

  const leaderboard = useMemo(() => {
    const ranked = listStudentProfiles()
      .sort((a, b) => b.itemLevel - a.itemLevel || a.name.localeCompare(b.name))
      .map((entry, index) => ({ ...entry, rank: index + 1 }));
    const top = ranked.slice(0, 5);
    const me = ranked.find((entry) => entry.userId === profile.userId) ?? null;
    return { top, me, total: ranked.length };
  }, [profile.userId, profile.itemLevel, questRefreshTick]);

  const enhanceEquipment = (itemId: string, baseCost: number, powerPerLevel: number) => {
    const currentLevel = inventory.counts[itemId] ?? 0;
    const cost = baseCost + currentLevel * 9;
    const latest = getStudentProfile(profile.userId) ?? profile;
    const totalMoney = latest.sillang + latest.gold;
    if (totalMoney < cost) return;
    const nextMoney = totalMoney - cost;
    const nextProfile = patchStudentProfile(profile.userId, {
      sillang: nextMoney,
      gold: 0,
    });
    if (!nextProfile) return;
    const nextInventory = {
      counts: {
        ...inventory.counts,
        [itemId]: currentLevel + 1,
      },
    };
    setInventory(nextInventory);
    writeInventory(profile.userId, nextInventory);
    onProfileUpdated(nextProfile);
    setEnhanceStatus(`Enhancement succeeded. +${powerPerLevel} combat power.`);
  };

  const claimTeacherGuildMission = () => {
    if (!guildMission) return;
    if (guildMission.claimedUserIds.includes(profile.userId)) return;
    const updatedMission = claimGuildMissionReward(guildMission.id, profile.userId);
    if (!updatedMission) return;
    const latest = getStudentProfile(profile.userId) ?? profile;
    const next = patchStudentProfile(profile.userId, {
      sillang: latest.sillang + latest.gold + updatedMission.rewardGold,
      gold: 0,
    });
    if (next) onProfileUpdated(next);
    setGuildMission(updatedMission);
  };

  const submitContribution = () => {
    if (!guildMission) return;
    const updatedMission = submitGuildContribution(
      guildMission.id,
      profile.userId,
      contributionScore,
      contributionNote,
    );
    if (!updatedMission) {
      setContributionStatus("Failed to submit contribution evidence.");
      return;
    }
    setGuildMission(updatedMission);
    setContributionStatus("Contribution evidence submitted.");
    setContributionNote("");
  };

  return (
    <section className="space-y-5">
      <section className="grid gap-4 xl:grid-cols-[1.45fr_0.68fr_0.56fr]">
        <div className="relative overflow-hidden rounded-2xl border border-amber-200/45 bg-gradient-to-br from-slate-950/95 via-[#101a33]/92 to-slate-900/95 p-4 shadow-[0_0_0_1px_rgba(251,191,36,0.13),0_20px_40px_rgba(2,6,23,0.82)]">
          <div
            className="pointer-events-none absolute inset-0 opacity-55"
            style={{
              background:
                "radial-gradient(circle at 8% 12%, rgba(251,191,36,0.16), transparent 28%), radial-gradient(circle at 88% 85%, rgba(56,189,248,0.16), transparent 33%)",
            }}
          />
          <div className="relative grid gap-3 md:grid-cols-[104px_minmax(0,1fr)_188px]">
            <div className="flex h-28 items-center justify-center rounded-xl border border-amber-300/40 bg-slate-900/92 text-amber-100 shadow-inner">
              <Swords className="h-10 w-10" />
            </div>
            <div className="grid gap-1 text-sm">
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-cyan-200/90">
                Adventurer Profile
              </p>
              <p className="text-2xl font-black tracking-tight text-slate-50">{profile.name}</p>
              <p className="text-lg font-bold text-amber-100">{profile.learnerClass}</p>
              <p className="text-slate-200">Adventurer Level Lv. {profile.level}</p>
              <p className="text-[11px] text-cyan-200">XP {profile.xp}/100</p>
              <p className="text-[11px] text-violet-200">
                Equipment enhancement bonus +{enhancementBonus}
              </p>
              <p className="pt-1 text-[11px] text-cyan-200">Oracle Progress: {questProgress.done}/{questProgress.total} approved today</p>
              <div className="h-1.5 rounded-full bg-slate-800/90">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-400 to-amber-300 transition-all duration-500"
                  style={{ width: `${questProgress.percent}%` }}
                />
              </div>
            </div>
            <div className="rounded-xl border border-amber-300/40 bg-slate-900/85 p-3 text-center shadow-inner">
              <p className="text-[11px] font-semibold tracking-[0.22em] text-amber-200">COMBAT POWER</p>
              <p className="mt-1 text-4xl font-black leading-none text-amber-100">{combatPower}</p>
              <p className="mt-1 text-[11px] text-slate-300">Base 1000 + equipment enhancement</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-cyan-300/30 bg-gradient-to-b from-slate-950/95 to-[#111b31]/90 p-4 shadow-[0_0_0_1px_rgba(56,189,248,0.12),0_16px_30px_rgba(2,6,23,0.78)]">
          <div className="space-y-2">
            <div className="rounded-xl border border-cyan-300/35 bg-slate-900/82 p-3">
              <p className="text-[11px] uppercase tracking-[0.18em] text-cyan-200">Money</p>
              <p className="text-2xl font-black text-amber-100">{profile.sillang + profile.gold}</p>
              <p className="mt-1 text-[11px] text-slate-300">Unified currency for shop, rewards, and enhancement</p>
            </div>
            <p className="pt-1 text-[11px] text-slate-300">
              Money is the only currency used in this realm.
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-violet-300/35 bg-gradient-to-b from-slate-950/95 to-[#1a1431]/88 p-4 shadow-[0_0_0_1px_rgba(167,139,250,0.12),0_16px_30px_rgba(2,6,23,0.78)]">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-200" />
            <p className="text-[11px] uppercase tracking-[0.18em] text-violet-200">Current Ranking</p>
          </div>
          {leaderboard.me ? (
            <p className="mt-2 text-xs text-cyan-100">
              Your Rank: <span className="font-bold text-amber-100">#{leaderboard.me.rank}</span> /{" "}
              {leaderboard.total}
            </p>
          ) : (
            <p className="mt-2 text-xs text-slate-300">No ranking data yet.</p>
          )}
          <ul className="mt-3 space-y-1 text-[11px] text-slate-200">
            {leaderboard.top.map((entry) => (
              <li
                key={entry.userId}
                className={`flex items-center justify-between rounded px-2 py-1 ${
                  entry.userId === profile.userId
                    ? "border border-amber-300/45 bg-amber-500/10 text-amber-100"
                    : "border border-slate-700/70 bg-slate-800/60"
                }`}
              >
                <span className="truncate">
                  #{entry.rank} {entry.name}
                </span>
                <span className="ml-2 font-semibold">{entry.itemLevel}</span>
              </li>
            ))}
          </ul>

        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.35fr_0.95fr]">
        <article className="rounded-2xl border border-amber-300/45 bg-gradient-to-b from-slate-950/95 to-[#0f1a30]/90 p-4 shadow-[0_0_0_1px_rgba(251,191,36,0.12),0_18px_30px_rgba(2,6,23,0.78)]">
          <h3 className="text-xl font-black text-amber-100">Today&apos;s Orders</h3>
          <p className="mt-1 text-[11px] text-cyan-200">
            Source: {questSource === "vertex" ? "Oracle (Vertex AI)" : "Local fallback engine"}
          </p>
          <button
            type="button"
            onClick={() => {
              clearTodayQuestPack(profile.userId);
              setDailyQuest(null);
              setQuestRefreshTick((prev) => prev + 1);
            }}
            className="mt-1 rounded border border-slate-500 px-2 py-1 text-[11px] text-slate-200"
          >
            Refresh today&apos;s orders
          </button>
          {questSource === "local-fallback" && questFallbackReason && (
            <p className="mt-1 text-[11px] text-rose-200">
              Fallback reason: {questFallbackReason}
            </p>
          )}
          {isLoadingQuest && (
            <p className="mt-2 text-xs text-slate-300">Generating today's missions...</p>
          )}
          <ul className="mt-3 space-y-2">
            {(dailyQuest?.quests ?? []).map((quest, idx) => (
              <li
                key={quest.id}
                className="rounded-xl border border-sky-300/25 bg-slate-900/84 p-3 shadow-inner transition hover:-translate-y-0.5 hover:border-sky-300/45"
              >
                <p className="text-sm font-bold text-slate-100">
                  {idx + 1}. {quest.title}
                </p>
                <p className="mt-1 text-xs text-slate-300">{quest.description}</p>
                <p className="mt-1 text-[11px] text-amber-300">
                  Difficulty: {quest.difficulty} · Reward: {quest.rewardSillang}S /{" "}
                  {quest.rewardStatPoint > 0 ? "+" : ""}
                  {quest.rewardStatPoint}
                </p>
                <p className="mt-2 text-[11px] text-cyan-200">
                  {quest.reviewStatus === "approved"
                    ? "Approved by instructor"
                    : quest.reviewStatus === "pending"
                      ? "Waiting for instructor review"
                      : quest.reviewStatus === "redo"
                        ? "Redo requested"
                        : "Click to complete this quest in a separate window."}
                </p>
                <button
                  type="button"
                  onClick={() => router.push(`/student/quest/${encodeURIComponent(quest.id)}`)}
                  className="mt-2 rounded-lg border border-cyan-300/40 bg-cyan-500/20 px-3 py-1 text-[11px] font-semibold text-cyan-100 disabled:opacity-40"
                >
                  {quest.reviewStatus === "approved"
                    ? "View quest record"
                    : quest.reviewStatus === "pending"
                      ? "View review status"
                      : quest.reviewStatus === "redo"
                        ? "Redo quest"
                        : "Enter quest"}
                </button>
              </li>
            ))}
          </ul>
        </article>

        <div className="grid gap-4">
          <article className="rounded-2xl border border-cyan-300/35 bg-gradient-to-b from-slate-950/95 to-[#101a2d]/88 p-4 shadow-[0_0_0_1px_rgba(56,189,248,0.12),0_16px_26px_rgba(2,6,23,0.76)]">
            <h3 className="text-lg font-black text-cyan-100">Guild Directive</h3>
            {!guildMission ? (
              <div className="mt-3 rounded-xl border border-blue-300/30 bg-slate-900/85 p-3">
                <p className="text-sm text-slate-300">
                  No guild mission has been published by an instructor yet.
                </p>
              </div>
            ) : (
              <div className="mt-3 rounded-xl border border-blue-300/30 bg-slate-900/85 p-3">
                <div className="grid grid-cols-4 gap-2 pb-3">
                  <div className="rounded border border-blue-300/40 bg-blue-950/70 p-2 text-center text-[11px] text-slate-200">
                    <Shield className="mx-auto mb-1 h-4 w-4 text-amber-200" />
                    Party
                  </div>
                  <div className="rounded border border-blue-300/40 bg-blue-950/70 p-2 text-center text-[11px] text-slate-200">
                    <Sparkles className="mx-auto mb-1 h-4 w-4 text-amber-200" />
                    Mission
                  </div>
                  <div className="rounded border border-blue-300/40 bg-blue-950/70 p-2 text-center text-[11px] text-slate-200">
                    <Swords className="mx-auto mb-1 h-4 w-4 text-amber-200" />
                    Team
                  </div>
                  <div className="rounded border border-blue-300/40 bg-blue-950/70 p-2 text-center text-[11px] text-slate-200">
                    <FlaskConical className="mx-auto mb-1 h-4 w-4 text-amber-200" />
                    Guild
                  </div>
                </div>
                <p className="text-sm font-bold text-slate-100">{guildMission.title}</p>
                <p className="mt-1 text-xs text-slate-300">{guildMission.objective}</p>
                <ul className="mt-2 space-y-1 text-[11px] text-slate-300">
                  {guildMission.roleHints.slice(0, 3).map((hint) => (
                    <li key={hint}>- {hint}</li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={claimTeacherGuildMission}
                  disabled={guildMission.claimedUserIds.includes(profile.userId)}
                  className="mt-3 w-full rounded-lg border border-amber-300/40 bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-100 disabled:opacity-40"
                >
                  {guildMission.claimedUserIds.includes(profile.userId)
                    ? "Guild mission reward already claimed"
                  : `Report guild mission completion (+${guildMission.rewardGold} Money)`}
                </button>
                <div className="mt-3 rounded border border-slate-700 bg-slate-950/70 p-2">
                  <p className="text-[11px] text-slate-300">
                    Your role: {guildMission.roleAssignments[profile.userId] ?? "Contributor"}
                  </p>
                  <p className="text-[11px] text-slate-300">
                    Contribution score: {guildMission.contributionScores[profile.userId] ?? 0}/100
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      type="range"
                      min={5}
                      max={30}
                      step={5}
                      value={contributionScore}
                      onChange={(event) => setContributionScore(Number(event.target.value))}
                      className="w-full"
                    />
                    <span className="text-xs text-cyan-200">+{contributionScore}</span>
                  </div>
                  <input
                    type="text"
                    value={contributionNote}
                    onChange={(event) => setContributionNote(event.target.value)}
                    placeholder="Contribution evidence note"
                    className="mt-2 w-full rounded border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={submitContribution}
                    className="mt-2 rounded border border-cyan-400/50 bg-cyan-500/20 px-2 py-1 text-xs text-cyan-100"
                  >
                    Submit contribution
                  </button>
                  {contributionStatus ? (
                    <p className="mt-1 text-[11px] text-emerald-200">{contributionStatus}</p>
                  ) : null}
                </div>
              </div>
            )}
          </article>

          <article className="rounded-2xl border border-violet-300/30 bg-gradient-to-b from-slate-950/95 to-[#171227]/88 p-4 shadow-[0_0_0_1px_rgba(167,139,250,0.12),0_16px_26px_rgba(2,6,23,0.75)]">
            <h3 className="text-lg font-black text-violet-100">Guild Shop & Inventory</h3>
            <div className="mt-3 space-y-2 text-xs">
              {classItemCatalog[profile.learnerClass].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => enhanceEquipment(item.id, item.enhanceCost, item.powerPerLevel)}
                  className="grid w-full grid-cols-[1fr_auto] items-center rounded-xl border border-blue-300/30 bg-slate-900/85 px-3 py-2 text-left text-slate-200 transition hover:-translate-y-0.5 hover:border-violet-300/45"
                >
                  <span>
                    <span className="block text-sm font-semibold text-slate-100">{item.name}</span>
                    <span className="text-[11px] text-slate-300">
                      {item.description} · Lv {inventory.counts[item.id] ?? 0} · Cost{" "}
                      {item.enhanceCost + (inventory.counts[item.id] ?? 0) * 9} Money · CP +{item.powerPerLevel}
                    </span>
                  </span>
                  <span className="rounded border border-cyan-300/40 bg-cyan-500/20 px-2 py-1 text-[11px]">
                    Enhance
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-2 inline-flex items-center gap-1 text-[11px] text-cyan-200">
              <WandSparkles className="h-3.5 w-3.5" />
              Class-exclusive 5-item lineup.
            </p>
            {enhanceStatus ? <p className="mt-1 text-[11px] text-emerald-200">{enhanceStatus}</p> : null}
          </article>
        </div>
      </section>

      <AiTrustPanel
        userId={profile.userId}
        questSource={questSource}
        fallbackReason={questFallbackReason}
        onResetRequested={() => setQuestRefreshTick((prev) => prev + 1)}
      />
    </section>
  );
}
