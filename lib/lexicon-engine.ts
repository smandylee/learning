import type { RadarPoint } from "@/lib/analysis-engine";

export type LearnerClass =
  | "Syntax Mage"
  | "Verbal Knight"
  | "Etymology Sage"
  | "Inquisitor"
  | "Creative Bard"
  | "Chronomancer"
  | "Ranger"
  | "Foundation Alchemist";

export type QuestDifficulty = "Beginner" | "Intermediate" | "Advanced";
export type QuestMissionType = "free-writing" | "keyword-check" | "multiple-choice";
export type QuestReviewStatus = "not-submitted" | "pending" | "approved" | "redo";

export interface QuestMission {
  type: QuestMissionType;
  instruction: string;
  minWords: number;
  requiredKeywords: string[];
  quizQuestion: string;
  quizOptions: string[];
  quizAnswerIndex: number;
}

export interface QuestSubmission {
  text: string;
  selectedOptionIndex: number | null;
  success: boolean;
  submittedAt: string;
}

export interface DailyQuest {
  id: string;
  title: string;
  description: string;
  difficulty: QuestDifficulty;
  rewardSillang: number;
  rewardStatPoint: number;
  rewardStat: string;
  mission: QuestMission;
  submission: QuestSubmission | null;
  reviewStatus: QuestReviewStatus;
  reviewNote: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  done: boolean;
}

export interface QuestPack {
  generatedAt: string;
  learnerClass: LearnerClass;
  itemLevelAtGeneration: number;
  quests: DailyQuest[];
}

export interface GuildMember {
  id: string;
  name: string;
  guild: string;
  learnerClass: LearnerClass;
  itemLevel: number;
  stats: Record<string, number>;
}

export const learnerClassCatalog: Array<{
  id: LearnerClass;
  subtitle: string;
  style: string;
}> = [
  { id: "Syntax Mage", subtitle: "Visual grammar architect", style: "from-cyan-500 to-blue-500" },
  { id: "Verbal Knight", subtitle: "Action-oriented speaking challenger", style: "from-emerald-500 to-lime-500" },
  { id: "Etymology Sage", subtitle: "Word origin and concept explorer", style: "from-amber-500 to-orange-500" },
  { id: "Inquisitor", subtitle: "Nuance and spelling perfectionist", style: "from-fuchsia-500 to-pink-500" },
  { id: "Creative Bard", subtitle: "Creative writing and expression specialist", style: "from-violet-500 to-purple-500" },
  { id: "Chronomancer", subtitle: "Routine and schedule strategist", style: "from-sky-500 to-indigo-500" },
  { id: "Ranger", subtitle: "Long-term practice finisher", style: "from-rose-500 to-red-500" },
  { id: "Foundation Alchemist", subtitle: "Fundamental grammar rebuilder", style: "from-teal-500 to-cyan-500" },
];

const baseQuestPool: Record<
  LearnerClass,
  Array<{
    title: string;
    description: string;
    rewardStat: string;
  }>
> = {
  "Syntax Mage": [
    {
      title: "Relative Clause Mapping",
      description: "Find three relative-clause sentences from a news article and draw their structure.",
      rewardStat: "Grammar",
    },
    {
      title: "Sentence Dissection Drill",
      description: "Break five complex sentences into subject, verb, and modifiers.",
      rewardStat: "Syntax",
    },
    {
      title: "Grammar Rune Review",
      description: "Review three frequently missed grammar rules and summarize each on a card.",
      rewardStat: "Grammar",
    },
  ],
  "Verbal Knight": [
    {
      title: "1-Minute Shadowing Duel",
      description: "Listen to AI audio, shadow for one minute, and submit your recording.",
      rewardStat: "Speaking",
    },
    {
      title: "Impromptu Speaking Mission",
      description: "Deliver a 90-second speech on the given topic in one take.",
      rewardStat: "Confidence",
    },
    {
      title: "20-Combo Expression Drill",
      description: "Use ten expressions learned today twice each aloud.",
      rewardStat: "Speaking",
    },
  ],
  "Etymology Sage": [
    {
      title: "Etymology Chronicle Quest",
      description: "Research five key word origins and extend related vocabulary.",
      rewardStat: "Vocabulary",
    },
    {
      title: "Prefix/Suffix Pattern Analysis",
      description: "Find five prefix/suffix patterns in today's passage and explain meaning shifts.",
      rewardStat: "Vocabulary",
    },
    {
      title: "Word History Commentary",
      description: "Choose three words and write three-sentence background stories for each.",
      rewardStat: "Knowledge",
    },
  ],
  Inquisitor: [
    {
      title: "Nuance Distinction Test",
      description: "Differentiate five similar expression pairs with example sentences.",
      rewardStat: "Accuracy",
    },
    {
      title: "Error Tracking Mission",
      description: "Find ten errors in a short passage, fix them, and record the rules.",
      rewardStat: "Accuracy",
    },
    {
      title: "Precision Review Report",
      description: "Self-edit one recent writing sample and list three improvement points.",
      rewardStat: "Writing",
    },
  ],
  "Creative Bard": [
    {
      title: "English Journal Quest",
      description: "Write a 120-word English journal about your day.",
      rewardStat: "Writing",
    },
    {
      title: "Imagination Essay",
      description: "Choose one theme and complete a three-paragraph essay.",
      rewardStat: "Creativity",
    },
    {
      title: "Story Remix",
      description: "Rewrite a short article in your own style.",
      rewardStat: "Writing",
    },
  ],
  Chronomancer: [
    {
      title: "Timed Vocabulary Ritual",
      description: "Memorize 30 words at a fixed time and complete a self-test.",
      rewardStat: "Consistency",
    },
    {
      title: "Routine Calendar Check",
      description: "Complete three study blocks according to your schedule.",
      rewardStat: "Consistency",
    },
    {
      title: "Review Time Attack",
      description: "Review yesterday's work within 15 minutes and rework only mistakes.",
      rewardStat: "Retention",
    },
  ],
  Ranger: [
    {
      title: "Shadowing Marathon",
      description: "Complete a continuous 20-minute shadowing session.",
      rewardStat: "Persistence",
    },
    {
      title: "Deep Focus Raid",
      description: "Analyze two difficult passages fully and extract core sentences.",
      rewardStat: "Stamina",
    },
    {
      title: "Completion Logbook",
      description: "Record three study tasks you completed this week without quitting.",
      rewardStat: "Persistence",
    },
  ],
  "Foundation Alchemist": [
    {
      title: "Grammar Crafting Lab",
      description: "Create nine example sentences using three fundamental grammar patterns.",
      rewardStat: "Grammar",
    },
    {
      title: "Foundation Recovery Quest",
      description: "Rebuild five frequently missed sentence patterns with correct forms.",
      rewardStat: "Foundation",
    },
    {
      title: "Sentence Transformation Drill",
      description: "Convert ten present-tense sentences into past and question forms.",
      rewardStat: "Grammar",
    },
  ],
};

export function toLearnerClass(coreSoul: string): LearnerClass {
  if (coreSoul === "Syntax Mage") return "Syntax Mage";
  if (coreSoul === "Verbal Knight") return "Verbal Knight";
  if (coreSoul === "Etymology Sage") return "Etymology Sage";
  if (coreSoul === "Inquisitor") return "Inquisitor";
  if (coreSoul === "Creative Bard") return "Creative Bard";
  if (coreSoul === "Chronomancer") return "Chronomancer";
  if (coreSoul === "Ranger") return "Ranger";
  return "Foundation Alchemist";
}

export function computeItemLevel(radarData: RadarPoint[]): number {
  if (!radarData.length) return 1000;
  const avg = radarData.reduce((sum, point) => sum + point.score, 0) / radarData.length;
  return Math.max(1000, Math.round(1000 + avg * 10));
}

export function generateDailyQuests(
  learnerClass: LearnerClass,
  itemLevel: number,
  dateSeed: string,
): QuestPack {
  const pool = baseQuestPool[learnerClass];
  const offset = [...`${learnerClass}-${dateSeed}`].reduce(
    (acc, char) => acc + char.charCodeAt(0),
    0,
  ) % Math.max(1, pool.length);
  const rotatedPool = [...pool.slice(offset), ...pool.slice(0, offset)];

  const difficulty: QuestDifficulty =
    itemLevel >= 1550 ? "Advanced" : itemLevel >= 1250 ? "Intermediate" : "Beginner";

  const quests = rotatedPool.slice(0, 3).map((quest, idx) => ({
    id: `${dateSeed}-${learnerClass}-${idx}`,
    title: quest.title,
    description: quest.description,
    difficulty,
    rewardSillang: Math.max(24, Math.round(itemLevel / 18) + idx * 6),
    rewardStatPoint: 2 + idx,
    rewardStat: quest.rewardStat,
    mission: buildQuestMission(quest.title, quest.description, idx),
    submission: null,
    reviewStatus: "not-submitted" as const,
    reviewNote: "",
    reviewedAt: null,
    reviewedBy: null,
    done: false,
  }));
  return {
    generatedAt: dateSeed,
    learnerClass,
    itemLevelAtGeneration: itemLevel,
    quests,
  };
}

function buildQuestMission(title: string, description: string, idx: number): QuestMission {
  if (idx % 3 === 0) {
    return {
      type: "free-writing",
      instruction: `Write your ${title} outcome in English using 2-4 sentences.`,
      minWords: 30,
      requiredKeywords: [],
      quizQuestion: "",
      quizOptions: [],
      quizAnswerIndex: 0,
    };
  }

  if (idx % 3 === 1) {
    const requiredKeywords = extractKeywords(title, description);
    return {
      type: "keyword-check",
      instruction: `Write a learning summary including all keywords: ${requiredKeywords.join(", ")}`,
      minWords: 20,
      requiredKeywords,
      quizQuestion: "",
      quizOptions: [],
      quizAnswerIndex: 0,
    };
  }

  return {
    type: "multiple-choice",
    instruction: "Answer the multiple-choice question below and submit.",
    minWords: 0,
    requiredKeywords: [],
    quizQuestion: `What should you do first before starting "${title}"?`,
    quizOptions: [
      "Set a clear goal and time limit first.",
      "Submit immediately without preparation.",
      "Look for reward shortcuts before working.",
      "Copy someone else's output directly.",
    ],
    quizAnswerIndex: 0,
  };
}

function extractKeywords(title: string, description: string): string[] {
  const source = `${title} ${description}`
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .map((word) => word.trim())
    .filter((word) => word.length >= 2);
  const unique = Array.from(new Set(source));
  return unique.slice(0, 3);
}

export function validateQuestPack(input: unknown): QuestPack {
  if (typeof input !== "object" || input === null) {
    throw new Error("Invalid quest pack: root must be object.");
  }
  const value = input as Record<string, unknown>;
  if (typeof value.generatedAt !== "string" || !value.generatedAt) {
    throw new Error("Invalid quest pack: generatedAt is required.");
  }
  if (typeof value.learnerClass !== "string") {
    throw new Error("Invalid quest pack: learnerClass is required.");
  }
  if (typeof value.itemLevelAtGeneration !== "number") {
    throw new Error("Invalid quest pack: itemLevelAtGeneration must be number.");
  }
  if (!Array.isArray(value.quests) || value.quests.length !== 3) {
    throw new Error("Invalid quest pack: quests must include exactly 3 entries.");
  }

  const quests = value.quests.map((item, idx) => {
    if (typeof item !== "object" || item === null) {
      throw new Error(`Invalid quest pack: quest[${idx}] must be object.`);
    }
    const quest = item as Record<string, unknown>;
    if (typeof quest.id !== "string" || typeof quest.title !== "string") {
      throw new Error(`Invalid quest pack: quest[${idx}] id/title invalid.`);
    }
    if (typeof quest.description !== "string" || typeof quest.rewardStat !== "string") {
      throw new Error(`Invalid quest pack: quest[${idx}] description/stat invalid.`);
    }
    if (
      typeof quest.rewardSillang !== "number" ||
      typeof quest.rewardStatPoint !== "number" ||
      typeof quest.done !== "boolean"
    ) {
      throw new Error(`Invalid quest pack: quest[${idx}] reward/done invalid.`);
    }
    const difficulty = readQuestDifficulty(quest.difficulty);
    const mission = readQuestMission(quest.mission, quest.title, quest.description, idx);
    const submission = readQuestSubmission(quest.submission);
    const reviewStatus = readReviewStatus(quest.reviewStatus, quest.done);
    return {
      id: quest.id,
      title: quest.title,
      description: quest.description,
      difficulty,
      rewardSillang: quest.rewardSillang,
      rewardStatPoint: quest.rewardStatPoint,
      rewardStat: quest.rewardStat,
      mission,
      submission,
      reviewStatus,
      reviewNote: typeof quest.reviewNote === "string" ? quest.reviewNote : "",
      reviewedAt: typeof quest.reviewedAt === "string" ? quest.reviewedAt : null,
      reviewedBy: typeof quest.reviewedBy === "string" ? quest.reviewedBy : null,
      done: quest.done,
    };
  });

  return {
    generatedAt: value.generatedAt,
    learnerClass: toLearnerClass(String(value.learnerClass)),
    itemLevelAtGeneration: value.itemLevelAtGeneration,
    quests,
  };
}

function readReviewStatus(value: unknown, doneValue: unknown): QuestReviewStatus {
  if (
    value === "not-submitted" ||
    value === "pending" ||
    value === "approved" ||
    value === "redo"
  ) {
    return value;
  }
  if (doneValue === true) return "approved";
  return "not-submitted";
}

function readQuestDifficulty(value: unknown): QuestDifficulty {
  if (value === "Beginner" || value === "Intermediate" || value === "Advanced") {
    return value;
  }
  return "Intermediate";
}

function readQuestMission(
  value: unknown,
  title: string,
  description: string,
  idx: number,
): QuestMission {
  const fallbackMission = buildQuestMission(title, description, idx);
  if (typeof value !== "object" || value === null) {
    return fallbackMission;
  }
  const mission = value as Record<string, unknown>;
  const type = mission.type;
  const normalizedType: QuestMissionType =
    type === "free-writing" || type === "keyword-check" || type === "multiple-choice"
      ? type
      : idx % 3 === 0
        ? "free-writing"
        : idx % 3 === 1
          ? "keyword-check"
          : "multiple-choice";

  const requiredKeywords = Array.isArray(mission.requiredKeywords)
    ? mission.requiredKeywords
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
    : fallbackMission.requiredKeywords;
  const quizOptions = Array.isArray(mission.quizOptions)
    ? mission.quizOptions
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
    : fallbackMission.quizOptions;

  return {
    type: normalizedType,
    instruction:
      typeof mission.instruction === "string" && mission.instruction.trim()
        ? mission.instruction.trim()
        : fallbackMission.instruction,
    minWords:
      typeof mission.minWords === "number" && Number.isFinite(mission.minWords)
        ? Math.max(0, Math.floor(mission.minWords))
        : normalizedType === "free-writing"
          ? 30
          : normalizedType === "keyword-check"
            ? 20
            : 0,
    requiredKeywords:
      normalizedType === "keyword-check"
        ? requiredKeywords.length > 0
          ? requiredKeywords
          : fallbackMission.requiredKeywords
        : [],
    quizQuestion:
      typeof mission.quizQuestion === "string" ? mission.quizQuestion : fallbackMission.quizQuestion,
    quizOptions:
      normalizedType === "multiple-choice"
        ? quizOptions.length === 4
          ? quizOptions
          : fallbackMission.quizOptions
        : [],
    quizAnswerIndex:
      typeof mission.quizAnswerIndex === "number" && Number.isFinite(mission.quizAnswerIndex)
        ? Math.max(0, Math.floor(mission.quizAnswerIndex))
        : fallbackMission.quizAnswerIndex,
  };
}

function readQuestSubmission(value: unknown): QuestSubmission | null {
  if (typeof value !== "object" || value === null) return null;
  const submission = value as Record<string, unknown>;
  if (typeof submission.success !== "boolean") return null;
  return {
    text: typeof submission.text === "string" ? submission.text : "",
    selectedOptionIndex:
      typeof submission.selectedOptionIndex === "number" &&
      Number.isFinite(submission.selectedOptionIndex)
        ? submission.selectedOptionIndex
        : null,
    success: submission.success,
    submittedAt:
      typeof submission.submittedAt === "string" ? submission.submittedAt : new Date().toISOString(),
  };
}

export function weakestGuildStat(members: GuildMember[]): string {
  if (!members.length) return "N/A";
  const totals: Record<string, number> = {};
  members.forEach((member) => {
    Object.entries(member.stats).forEach(([key, score]) => {
      totals[key] = (totals[key] ?? 0) + score;
    });
  });

  let weakest = "N/A";
  let weakestScore = Number.POSITIVE_INFINITY;
  Object.entries(totals).forEach(([key, sum]) => {
    const avg = sum / members.length;
    if (avg < weakestScore) {
      weakest = key;
      weakestScore = avg;
    }
  });
  return weakest;
}

export function buildPartyRecommendations(members: GuildMember[]): string[] {
  if (members.length < 2) {
    return ["At least two guild members are required to generate party matching."];
  }

  const syntax = members.filter((m) => m.learnerClass === "Syntax Mage");
  const verbal = members.filter((m) => m.learnerClass === "Verbal Knight");
  const routine = members.filter((m) => m.learnerClass === "Chronomancer");
  const creative = members.filter((m) => m.learnerClass === "Creative Bard");

  const recs: string[] = [];
  if (syntax[0] && verbal[0]) {
    recs.push(
      `${syntax[0].name} (Syntax Mage) + ${verbal[0].name} (Verbal Knight): Form a discussion party to strengthen grammar accuracy and speaking fluency together.`,
    );
  }
  if (routine[0] && creative[0]) {
    recs.push(
      `${routine[0].name} (Chronomancer) + ${creative[0].name} (Creative Bard): Blend routine-based tasks with creative output to improve completion and expression.`,
    );
  }
  if (!recs.length) {
    recs.push(
      `${members[0].name} + ${members[1].name}: Alternate conversation and sentence-correction missions as a complementary pair.`,
    );
  }
  return recs;
}

export function generatePartyQuest(members: GuildMember[]): {
  title: string;
  objective: string;
  rewardGold: number;
  roleHints: string[];
} {
  if (members.length < 4) {
    return {
      title: "Training Ground Co-op Mission",
      objective: "Form a 4-member party to unlock a class-synergy cooperative quest.",
      rewardGold: 0,
      roleHints: [],
    };
  }

  const names = members.map((m) => m.name).join(", ");
  const avgIlv = Math.round(members.reduce((sum, m) => sum + m.itemLevel, 0) / members.length);
  const rewardGold = Math.max(80, Math.round(avgIlv / 14));

  return {
    title: "Raid: Breakthrough at Lexicon Citadel",
    objective: `${names} must combine grammar accuracy and speaking fluency to complete and present a co-op script within 12 minutes.`,
    rewardGold,
    roleHints: members.map(
      (m) => `${m.name} (${m.learnerClass}) takes a core role based on their strongest stat.`,
    ),
  };
}
