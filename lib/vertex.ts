import type { AnalysisResult } from "@/lib/analysis-engine";
import { validateAnalysisResult } from "@/lib/analysis-result-schema";
import type { SurveyQuestion, SurveyResponseMap } from "@/lib/survey";
import { GoogleAuth } from "google-auth-library";

interface VertexConfig {
  projectId: string;
  location: string;
  model: string;
}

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

Input:
${JSON.stringify(compact, null, 2)}
`;
}

function parseJsonFromText(text: string): AnalysisResult {
  const normalized = text.trim().replace(/^```(?:json)?\s*|\s*```$/gim, "");
  const parsed = JSON.parse(normalized) as unknown;
  return validateAnalysisResult(parsed);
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
    // Uses moon-bot defaults for Gemini preview routing.
    location: process.env.VERTEX_LOCATION ?? "global",
    model: process.env.VERTEX_MODEL ?? "gemini-3-flash-preview",
  };

  if (!config.projectId) {
    throw new Error("Vertex configuration is missing: VERTEX_PROJECT_ID");
  }

  const endpoint = `https://${config.location}-aiplatform.googleapis.com/v1/projects/${config.projectId}/locations/${config.location}/publishers/google/models/${config.model}:generateContent`;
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
            maxOutputTokens: 1024,
            responseMimeType: "application/json",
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

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("Failed to parse Vertex response.");
  }

  return parseJsonFromText(text);
}
