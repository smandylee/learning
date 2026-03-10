import { describe, expect, it } from "vitest";
import {
  analyzeSurvey,
  analyzeWithFallback,
  findMissingAnswers,
} from "./analysis-engine";
import { surveyQuestions } from "./survey";

function createCompleteResponses() {
  return {
    q1: "q1_a",
    q2: "q2_a",
    q3: "q3_b",
    q4: "q4_b",
    q5: "q5_a",
    q6: "q6_b",
    q7: "q7_a",
    q8: "q8_b",
  };
}

describe("analysis engine", () => {
  it("returns all missing question IDs when no answers are provided", () => {
    const missing = findMissingAnswers(surveyQuestions, {});
    expect(missing.length).toBe(surveyQuestions.length);
    expect(missing).toContain("q1");
  });

  it("throws when analyzeSurvey receives incomplete responses", () => {
    const partial = createCompleteResponses();
    delete partial.q8;
    expect(() => analyzeSurvey(surveyQuestions, partial)).toThrow(
      "Missing responses",
    );
  });

  it("returns local fallback results when cloud analysis fails", async () => {
    const responses = createCompleteResponses();

    const output = await analyzeWithFallback(
      surveyQuestions,
      responses,
      async () => {
        throw new Error("API failed");
      },
    );

    expect(output.source).toBe("local-fallback");
    expect(output.result.coreSoul.length).toBeGreaterThan(0);
    expect(output.result.roadmap).toHaveLength(3);
  });
});
