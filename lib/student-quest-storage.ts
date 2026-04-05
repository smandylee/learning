import { validateQuestPack, type QuestPack } from "@/lib/lexicon-engine";

export const STUDENT_DAILY_QUEST_KEY_PREFIX = "lexicon.student.dailyquest.v2";

export function todaySeed(): string {
  return new Date().toISOString().slice(0, 10);
}

export function questStorageKey(userId: string, date = todaySeed()): string {
  return `${STUDENT_DAILY_QUEST_KEY_PREFIX}.${userId}.${date}`;
}

export function readTodayQuestPack(userId: string): QuestPack | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(questStorageKey(userId));
  if (!raw) return null;
  try {
    return validateQuestPack(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeTodayQuestPack(userId: string, pack: QuestPack): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(questStorageKey(userId), JSON.stringify(pack));
}

export function clearTodayQuestPack(userId: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(questStorageKey(userId));
}

export interface StoredQuestPackEntry {
  storageKey: string;
  userId: string;
  date: string;
  pack: QuestPack;
}

export function listStoredQuestPacks(): StoredQuestPackEntry[] {
  if (typeof window === "undefined") return [];
  const entries: StoredQuestPackEntry[] = [];
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const key = window.localStorage.key(i);
    if (!key || !key.startsWith(`${STUDENT_DAILY_QUEST_KEY_PREFIX}.`)) continue;
    const parts = key.split(".");
    if (parts.length < 5) continue;
    const userId = parts[4];
    const date = parts.slice(5).join(".");
    const raw = window.localStorage.getItem(key);
    if (!raw) continue;
    try {
      const pack = validateQuestPack(JSON.parse(raw));
      entries.push({ storageKey: key, userId, date, pack });
    } catch {
      // skip invalid entry
    }
  }
  return entries;
}

export function writeStoredQuestPack(entry: StoredQuestPackEntry): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(entry.storageKey, JSON.stringify(entry.pack));
}
