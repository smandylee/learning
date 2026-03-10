import { describe, expect, it } from "vitest";
import { validateAnalysisResult } from "./analysis-result-schema";

function createValidPayload() {
  return {
    coreSoul: "Adaptive Learner",
    resonanceMessage: "You build momentum steadily.",
    strengths: ["Strong visual structure"],
    growthEdges: ["Needs confidence reinforcement"],
    practicalInsights: ["Use short review loops"],
    radarData: [
      { subject: "Visual Understanding", score: 75, fullMark: 100 },
      { subject: "Logical Structuring", score: 62, fullMark: 100 },
    ],
    roadmap: [
      {
        stage: "Stage 1",
        goal: "Stabilize routine",
        actionItems: ["25-minute focus block"],
      },
    ],
  };
}

describe("analysis result schema validator", () => {
  it("returns normalized payload when shape is valid", () => {
    const payload = createValidPayload();
    const result = validateAnalysisResult(payload);

    expect(result.coreSoul).toBe(payload.coreSoul);
    expect(result.radarData).toHaveLength(2);
    expect(result.roadmap[0]?.actionItems).toHaveLength(1);
  });

  it("throws when required arrays are empty", () => {
    const payload = createValidPayload();
    payload.strengths = [];

    expect(() => validateAnalysisResult(payload)).toThrow(
      '"strengths" must contain at least one string item.',
    );
  });

  it("throws when radar score is not numeric", () => {
    const payload = createValidPayload();
    payload.radarData = [{ subject: "Visual", score: "high", fullMark: 100 }] as never;

    expect(() => validateAnalysisResult(payload)).toThrow(
      '"radarData[0].score" must be a number.',
    );
  });
});
