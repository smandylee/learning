import type {
  AnalysisResult,
  LearningRoadmapStep,
  RadarPoint,
} from "@/lib/analysis-engine";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readString(value: unknown, label: string): string {
  if (typeof value !== "string") {
    throw new Error(`Invalid analysis payload: "${label}" must be a string.`);
  }
  const normalized = value.trim();
  if (!normalized) {
    throw new Error(`Invalid analysis payload: "${label}" must not be empty.`);
  }
  return normalized;
}

function readStringArray(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) {
    throw new Error(`Invalid analysis payload: "${label}" must be an array.`);
  }

  const normalized = value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean);

  if (normalized.length === 0) {
    throw new Error(
      `Invalid analysis payload: "${label}" must contain at least one string item.`,
    );
  }

  return normalized;
}

function readRadarData(value: unknown): RadarPoint[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(
      'Invalid analysis payload: "radarData" must be a non-empty array.',
    );
  }

  return value.map((item, index) => {
    if (!isRecord(item)) {
      throw new Error(
        `Invalid analysis payload: "radarData[${index}]" must be an object.`,
      );
    }

    const subject = readString(item.subject, `radarData[${index}].subject`);
    const score =
      typeof item.score === "number" && Number.isFinite(item.score)
        ? Math.max(0, Math.min(100, item.score))
        : Number.NaN;
    const fullMark =
      typeof item.fullMark === "number" && Number.isFinite(item.fullMark)
        ? item.fullMark
        : Number.NaN;

    if (Number.isNaN(score)) {
      throw new Error(
        `Invalid analysis payload: "radarData[${index}].score" must be a number.`,
      );
    }

    if (Number.isNaN(fullMark) || fullMark <= 0) {
      throw new Error(
        `Invalid analysis payload: "radarData[${index}].fullMark" must be a positive number.`,
      );
    }

    return { subject, score, fullMark };
  });
}

function readRoadmap(value: unknown): LearningRoadmapStep[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(
      'Invalid analysis payload: "roadmap" must be a non-empty array.',
    );
  }

  return value.map((item, index) => {
    if (!isRecord(item)) {
      throw new Error(
        `Invalid analysis payload: "roadmap[${index}]" must be an object.`,
      );
    }

    const stage = readString(item.stage, `roadmap[${index}].stage`);
    const goal = readString(item.goal, `roadmap[${index}].goal`);
    const actionItems = readStringArray(
      item.actionItems,
      `roadmap[${index}].actionItems`,
    );

    return { stage, goal, actionItems };
  });
}

export function validateAnalysisResult(input: unknown): AnalysisResult {
  if (!isRecord(input)) {
    throw new Error("Invalid analysis payload: root must be an object.");
  }

  return {
    coreSoul: readString(input.coreSoul, "coreSoul"),
    resonanceMessage: readString(input.resonanceMessage, "resonanceMessage"),
    strengths: readStringArray(input.strengths, "strengths"),
    growthEdges: readStringArray(input.growthEdges, "growthEdges"),
    practicalInsights: readStringArray(input.practicalInsights, "practicalInsights"),
    radarData: readRadarData(input.radarData),
    roadmap: readRoadmap(input.roadmap),
  };
}
