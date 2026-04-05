export interface ScenarioTemplate {
  id: string;
  name: string;
  topic: string;
  level: string;
  durationMinutes: number;
  objectives: string[];
  activities: string[];
  assessment: string[];
  createdAt: string;
  updatedAt: string;
}

const SCENARIO_TEMPLATE_KEY = "lexicon.scenario.templates";

export function readScenarioTemplates(): ScenarioTemplate[] {
  if (typeof window === "undefined") return [];
  const raw = window.localStorage.getItem(SCENARIO_TEMPLATE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ScenarioTemplate =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as ScenarioTemplate).id === "string" &&
        typeof (item as ScenarioTemplate).name === "string",
    );
  } catch {
    return [];
  }
}

export function writeScenarioTemplates(templates: ScenarioTemplate[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SCENARIO_TEMPLATE_KEY, JSON.stringify(templates));
}

export function upsertScenarioTemplate(template: ScenarioTemplate): ScenarioTemplate[] {
  const current = readScenarioTemplates();
  const next = [template, ...current.filter((item) => item.id !== template.id)];
  writeScenarioTemplates(next);
  return next;
}

export function deleteScenarioTemplate(id: string): ScenarioTemplate[] {
  const current = readScenarioTemplates();
  const next = current.filter((item) => item.id !== id);
  writeScenarioTemplates(next);
  return next;
}
