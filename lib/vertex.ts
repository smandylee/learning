import { analyzeSurvey, type AnalysisResult } from "@/lib/analysis-engine";
import { validateAnalysisResult } from "@/lib/analysis-result-schema";
import type { SurveyQuestion, SurveyResponseMap } from "@/lib/survey";
import { GoogleAuth } from "google-auth-library";

interface VertexConfig {
  projectId: string;
  location: string;
  model: string;
}

const dimensionLabels: Record<string, string> = {
  visual: "Visual Understanding",
  logical: "Logical Structuring",
  active: "Action Engagement",
  confidence: "Learning Confidence",
  knowledge: "Current Knowledge",
};

function buildPrompt(
  questions: SurveyQuestion[],
  responses: SurveyResponseMap,
): string {
  const compact = questions.map((question) => {
    const selected = question.options.find(
      (option) => option.id === responses[question.id],
    );
    return {
      id: question.id,
      question: question.title,
      selected: selected?.label ?? "Unanswered",
      score: selected?.score ?? 0,
      dimension: question.dimension,
    };
  });

  return `
You are an empathetic educational analyst for SmartLearn AI.
Return ONLY valid JSON with keys:
coreSoul, resonanceMessage, strengths, growthEdges, practicalInsights, radarData, roadmap.
Use warm professional tone. No markdown.
For coreSoul, choose exactly one from:
Syntax Mage, Verbal Knight, Etymology Sage, Inquisitor,
Creative Bard, Chronomancer, Ranger, Foundation Alchemist.
Output rules:
- strengths/growthEdges/practicalInsights: each must be a non-empty string array (at least 3 items).
- radarData: must be a non-empty array with exactly 5 items. Each item must include subject, score (0-100), and fullMark (100).
- roadmap: must be a non-empty array with at least 3 items. Each item must include stage, goal, and non-empty actionItems array.

Input:
${JSON.stringify(compact, null, 2)}
`;
}

function extractJsonObjectCandidate(text: string): string {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) {
    return text.slice(start, end + 1);
  }
  return text;
}

function repairTruncatedJson(input: string): string {
  let inString = false;
  let escaped = false;
  let curlyOpen = 0;
  let squareOpen = 0;

  for (const char of input) {
    if (escaped) {
      escaped = false;
      continue;
    }

    if (char === "\\") {
      escaped = true;
      continue;
    }

    if (char === "\"") {
      inString = !inString;
      continue;
    }

    if (inString) continue;
    if (char === "{") curlyOpen += 1;
    if (char === "}" && curlyOpen > 0) curlyOpen -= 1;
    if (char === "[") squareOpen += 1;
    if (char === "]" && squareOpen > 0) squareOpen -= 1;
  }

  return `${input}${"]".repeat(squareOpen)}${"}".repeat(curlyOpen)}`;
}

function parseJsonLenient(text: string): Record<string, unknown> {
  const stripped = text.trim().replace(/^```(?:json)?\s*|\s*```$/gim, "");
  const candidates = [
    stripped,
    extractJsonObjectCandidate(stripped),
    repairTruncatedJson(stripped),
    repairTruncatedJson(extractJsonObjectCandidate(stripped)),
  ];

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as unknown;
      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // Try next candidate
    }
  }

  throw new Error("Invalid analysis payload: unable to parse model JSON output.");
}

function buildRadarDataFromResponses(
  questions: SurveyQuestion[],
  responses: SurveyResponseMap,
): Array<{ subject: string; score: number; fullMark: number }> {
  const buckets: Record<string, { sum: number; count: number }> = {
    visual: { sum: 0, count: 0 },
    logical: { sum: 0, count: 0 },
    active: { sum: 0, count: 0 },
    confidence: { sum: 0, count: 0 },
    knowledge: { sum: 0, count: 0 },
  };

  for (const question of questions) {
    const selectedOptionId = responses[question.id];
    if (!selectedOptionId) continue;
    const selectedOption = question.options.find(
      (option) => option.id === selectedOptionId,
    );
    if (!selectedOption) continue;
    buckets[question.dimension].sum += selectedOption.score;
    buckets[question.dimension].count += 1;
  }

  return Object.entries(buckets).map(([dimension, metric]) => ({
    subject: dimensionLabels[dimension] ?? dimension,
    score:
      metric.count === 0
        ? 0
        : Math.max(0, Math.min(100, Math.round((metric.sum / metric.count) * 20))),
    fullMark: 100,
  }));
}

function normalizeModelPayload(
  payload: Record<string, unknown>,
  questions: SurveyQuestion[],
  responses: SurveyResponseMap,
): Record<string, unknown> {
  const normalized = { ...payload };

  if (!Array.isArray(normalized.radarData) || normalized.radarData.length === 0) {
    normalized.radarData = buildRadarDataFromResponses(questions, responses);
  }

  if (!Array.isArray(normalized.roadmap) || normalized.roadmap.length === 0) {
    normalized.roadmap = [
      {
        stage: "Stage 1: Foundation Alignment (Weeks 1-2)",
        goal: "Build a stable learning rhythm and lower start-up friction.",
        actionItems: [
          "Start each session with a 20-minute focused block.",
          "Use one quick check-in question before and after each study session.",
        ],
      },
      {
        stage: "Stage 2: Applied Expansion (Weeks 3-5)",
        goal: "Improve transfer from concepts to applied problems.",
        actionItems: [
          "Practice 2-3 applied tasks per week and log common mistakes.",
          "Summarize one key concept per day in your own words.",
        ],
      },
      {
        stage: "Stage 3: Self-Directed Mastery (Week 6+)",
        goal: "Sustain progress with independent planning and feedback loops.",
        actionItems: [
          "Set a weekly target and review it every weekend.",
          "Keep one evidence note of growth after each completed task.",
        ],
      },
    ];
  }

  return normalized;
}

function parseJsonFromText(
  text: string,
  questions: SurveyQuestion[],
  responses: SurveyResponseMap,
): AnalysisResult {
  try {
    const parsed = parseJsonLenient(text);
    const hydrated = normalizeModelPayload(
      parsed,
      questions,
      responses,
    );
    return validateAnalysisResult(hydrated);
  } catch {
    // Keep user flow stable even when model emits malformed JSON.
    return analyzeSurvey(questions, responses);
  }
}

class VertexHttpError extends Error {
  status: number;
  retryable: boolean;

  constructor(status: number, message: string, retryable: boolean) {
    super(message);
    this.name = "VertexHttpError";
    this.status = status;
    this.retryable = retryable;
  }
}

function parseServiceAccountJson(raw: string): Record<string, unknown> {
  const normalized = raw.trim();
  if (normalized.startsWith("{")) {
    return JSON.parse(normalized) as Record<string, unknown>;
  }

  const decoded = Buffer.from(normalized, "base64").toString("utf-8");
  return JSON.parse(decoded) as Record<string, unknown>;
}

async function getVertexAccessToken(): Promise<string> {
  const scopes = ["https://www.googleapis.com/auth/cloud-platform"];
  const gcpKeyJson = process.env.GCP_KEY_JSON;

  if (gcpKeyJson) {
    const credentials = parseServiceAccountJson(gcpKeyJson);
    const auth = new GoogleAuth({
      credentials,
      scopes,
    });
    const token = await auth.getAccessToken();
    if (!token) {
      throw new Error("Failed to issue access token from service account JSON.");
    }
    return token;
  }

  const keyFile = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (keyFile) {
    const auth = new GoogleAuth({
      keyFilename: keyFile,
      scopes,
    });
    const token = await auth.getAccessToken();
    if (!token) {
      throw new Error("Failed to issue access token from key file.");
    }
    return token;
  }

  throw new Error(
    "Vertex credentials are missing. Set GCP_KEY_JSON or GOOGLE_APPLICATION_CREDENTIALS.",
  );
}

export async function runVertexAnalysis(
  questions: SurveyQuestion[],
  responses: SurveyResponseMap,
): Promise<AnalysisResult> {
  const config: VertexConfig = {
    projectId: process.env.VERTEX_PROJECT_ID ?? "",
    location: process.env.VERTEX_LOCATION ?? "global",
    model: process.env.VERTEX_MODEL ?? "gemini-3-flash-preview",
  };

  if (!config.projectId) {
    throw new Error("Vertex configuration is missing: VERTEX_PROJECT_ID");
  }

  const host =
    config.location === "global"
      ? "aiplatform.googleapis.com"
      : `${config.location}-aiplatform.googleapis.com`;
  const endpoint = `https://${host}/v1/projects/${config.projectId}/locations/${config.location}/publishers/google/models/${config.model}:generateContent`;
  const prompt = buildPrompt(questions, responses);
  const accessToken = await getVertexAccessToken();
  const timeoutMs = Math.max(1000, Number(process.env.VERTEX_TIMEOUT_MS ?? "12000"));
  const maxRetries = Math.max(0, Number(process.env.VERTEX_MAX_RETRIES ?? "1"));

  let responseText = "";
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timeoutHandle = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.5,
            maxOutputTokens: 1400,
            responseMimeType: "application/json",
            responseSchema: {
              type: "object",
              required: [
                "coreSoul",
                "resonanceMessage",
                "strengths",
                "growthEdges",
                "practicalInsights",
                "radarData",
                "roadmap",
              ],
              properties: {
                coreSoul: { type: "string" },
                resonanceMessage: { type: "string" },
                strengths: {
                  type: "array",
                  items: { type: "string" },
                  minItems: 1,
                },
                growthEdges: {
                  type: "array",
                  items: { type: "string" },
                  minItems: 1,
                },
                practicalInsights: {
                  type: "array",
                  items: { type: "string" },
                  minItems: 1,
                },
                radarData: {
                  type: "array",
                  minItems: 1,
                  items: {
                    type: "object",
                    required: ["subject", "score", "fullMark"],
                    properties: {
                      subject: { type: "string" },
                      score: { type: "number" },
                      fullMark: { type: "number" },
                    },
                  },
                },
                roadmap: {
                  type: "array",
                  minItems: 1,
                  items: {
                    type: "object",
                    required: ["stage", "goal", "actionItems"],
                    properties: {
                      stage: { type: "string" },
                      goal: { type: "string" },
                      actionItems: {
                        type: "array",
                        minItems: 1,
                        items: { type: "string" },
                      },
                    },
                  },
                },
              },
            },
          },
        }),
        signal: controller.signal,
      });

      responseText = await response.text();
      if (!response.ok) {
        const status = response.status;
        const retryable = status >= 500 || status === 429;
        const bodySnippet = responseText.slice(0, 300);
        throw new VertexHttpError(
          status,
          `Vertex request failed: ${status}${bodySnippet ? ` - ${bodySnippet}` : ""}`,
          retryable,
        );
      }
      break;
    } catch (error) {
      lastError = error;
      const isAbortError =
        typeof error === "object" &&
        error !== null &&
        "name" in error &&
        error.name === "AbortError";
      const isRetryableHttpError =
        error instanceof VertexHttpError && error.retryable;
      const shouldRetry =
        attempt < maxRetries && (isAbortError || isRetryableHttpError);

      if (!shouldRetry) {
        if (isAbortError) {
          throw new Error(`Vertex request timed out after ${timeoutMs}ms.`);
        }
        throw error;
      }
    } finally {
      clearTimeout(timeoutHandle);
    }
  }

  if (!responseText) {
    throw new Error(
      `Vertex response was empty after retries. Last error: ${String(lastError)}`,
    );
  }

  const data = JSON.parse(responseText) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const parts = data.candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .join("")
    .trim();

  if (!text) {
    return analyzeSurvey(questions, responses);
  }

  return parseJsonFromText(text, questions, responses);
}
