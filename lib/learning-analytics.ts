import type { DailyQuest } from "@/lib/lexicon-engine";

export interface WeakAreaMetric {
  key: string;
  redoCount: number;
  approvedCount: number;
  submissionCount: number;
  lastUpdatedAt: string;
  latestNote: string;
}

export interface StudentLearningAnalytics {
  userId: string;
  weakAreas: Record<string, WeakAreaMetric>;
  totalSubmissions: number;
  totalApproved: number;
  totalRedo: number;
  updatedAt: string;
}

function analyticsKey(userId: string): string {
  return `lexicon.analytics.${userId}`;
}

function defaultAnalytics(userId: string): StudentLearningAnalytics {
  return {
    userId,
    weakAreas: {},
    totalSubmissions: 0,
    totalApproved: 0,
    totalRedo: 0,
    updatedAt: new Date().toISOString(),
  };
}

export function readLearningAnalytics(userId: string): StudentLearningAnalytics {
  if (typeof window === "undefined") return defaultAnalytics(userId);
  const raw = window.localStorage.getItem(analyticsKey(userId));
  if (!raw) return defaultAnalytics(userId);
  try {
    const parsed = JSON.parse(raw) as StudentLearningAnalytics;
    if (!parsed || typeof parsed !== "object" || parsed.userId !== userId) {
      return defaultAnalytics(userId);
    }
    return parsed;
  } catch {
    return defaultAnalytics(userId);
  }
}

export function writeLearningAnalytics(analytics: StudentLearningAnalytics): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(analyticsKey(analytics.userId), JSON.stringify(analytics));
}

function getAreaKey(quest: DailyQuest): string {
  return `${quest.rewardStat}:${quest.mission.type}`;
}

export function recordQuestSubmission(userId: string, quest: DailyQuest): void {
  const analytics = readLearningAnalytics(userId);
  const key = getAreaKey(quest);
  const metric = analytics.weakAreas[key] ?? {
    key,
    redoCount: 0,
    approvedCount: 0,
    submissionCount: 0,
    lastUpdatedAt: new Date().toISOString(),
    latestNote: "",
  };
  metric.submissionCount += 1;
  metric.lastUpdatedAt = new Date().toISOString();

  analytics.weakAreas[key] = metric;
  analytics.totalSubmissions += 1;
  analytics.updatedAt = new Date().toISOString();
  writeLearningAnalytics(analytics);
}

export function recordInstructorDecision(
  userId: string,
  quest: DailyQuest,
  decision: "approved" | "redo",
  note: string,
): void {
  const analytics = readLearningAnalytics(userId);
  const key = getAreaKey(quest);
  const metric = analytics.weakAreas[key] ?? {
    key,
    redoCount: 0,
    approvedCount: 0,
    submissionCount: 0,
    lastUpdatedAt: new Date().toISOString(),
    latestNote: "",
  };

  if (decision === "approved") {
    metric.approvedCount += 1;
    analytics.totalApproved += 1;
  } else {
    metric.redoCount += 1;
    analytics.totalRedo += 1;
    metric.latestNote = note.trim();
  }

  metric.lastUpdatedAt = new Date().toISOString();
  analytics.weakAreas[key] = metric;
  analytics.updatedAt = new Date().toISOString();
  writeLearningAnalytics(analytics);
}

export function getWeakAreaRanking(userId: string): WeakAreaMetric[] {
  const analytics = readLearningAnalytics(userId);
  return Object.values(analytics.weakAreas).sort(
    (a, b) =>
      b.redoCount - a.redoCount ||
      b.submissionCount - a.submissionCount ||
      a.key.localeCompare(b.key),
  );
}

export function clearLearningAnalytics(userId: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(analyticsKey(userId));
}
