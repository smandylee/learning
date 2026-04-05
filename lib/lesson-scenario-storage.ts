export interface LessonScenario {
  id: string;
  title: string;
  topic: string;
  level: string;
  durationMinutes: number;
  objectives: string[];
  activities: string[];
  assessment: string[];
  aiSource: "vertex" | "local-fallback";
  createdAt: string;
  updatedAt: string;
}

const LESSON_SCENARIO_KEY = "lexicon.lesson.scenarios";

export function readLessonScenarios(): LessonScenario[] {
  if (typeof window === "undefined") return [];
  const raw = window.localStorage.getItem(LESSON_SCENARIO_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is LessonScenario =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as LessonScenario).id === "string",
    );
  } catch {
    return [];
  }
}

export function writeLessonScenarios(scenarios: LessonScenario[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LESSON_SCENARIO_KEY, JSON.stringify(scenarios));
}

export function upsertLessonScenario(scenario: LessonScenario): LessonScenario[] {
  const current = readLessonScenarios();
  const next = [scenario, ...current.filter((item) => item.id !== scenario.id)];
  writeLessonScenarios(next);
  return next;
}
