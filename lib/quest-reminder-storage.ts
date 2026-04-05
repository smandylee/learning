export interface QuestReminder {
  id: string;
  userId: string;
  message: string;
  createdAt: string;
  readAt: string | null;
}

const REMINDER_KEY_PREFIX = "lexicon.quest.reminders.";

function reminderKey(userId: string): string {
  return `${REMINDER_KEY_PREFIX}${userId}`;
}

export function readQuestReminders(userId: string): QuestReminder[] {
  if (typeof window === "undefined") return [];
  const raw = window.localStorage.getItem(reminderKey(userId));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is QuestReminder =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as QuestReminder).id === "string" &&
          typeof (item as QuestReminder).message === "string",
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

function writeQuestReminders(userId: string, reminders: QuestReminder[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(reminderKey(userId), JSON.stringify(reminders));
}

export function pushQuestReminders(userIds: string[], message: string): number {
  const cleanedMessage = message.trim();
  if (!cleanedMessage) return 0;
  const uniqueUserIds = Array.from(new Set(userIds.filter(Boolean)));
  uniqueUserIds.forEach((userId) => {
    const current = readQuestReminders(userId);
    const next: QuestReminder = {
      id: `reminder-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      userId,
      message: cleanedMessage,
      createdAt: new Date().toISOString(),
      readAt: null,
    };
    writeQuestReminders(userId, [next, ...current].slice(0, 20));
  });
  return uniqueUserIds.length;
}

export function markAllQuestRemindersRead(userId: string): QuestReminder[] {
  const current = readQuestReminders(userId);
  const next = current.map((item) =>
    item.readAt
      ? item
      : {
          ...item,
          readAt: new Date().toISOString(),
        },
  );
  writeQuestReminders(userId, next);
  return next;
}
