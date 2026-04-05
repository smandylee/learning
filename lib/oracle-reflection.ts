import { GoogleAuth } from "google-auth-library";

export interface ReflectionInput {
  totalMembers: number;
  pendingReviews: number;
  approvedCount: number;
  redoCount: number;
  weakestStat: string;
}

export interface ReflectionResult {
  source: "vertex" | "local-fallback";
  summary: string;
  actionItems: string[];
  fallbackReason: string | null;
}

function localReflection(input: ReflectionInput): ReflectionResult {
  return {
    source: "local-fallback",
    fallbackReason: "Using local reflection template.",
    summary: `This cycle tracked ${input.totalMembers} learners with ${input.pendingReviews} pending reviews. The weakest common stat was ${input.weakestStat}.`,
    actionItems: [
      "Prioritize 1:1 feedback for learners with repeated redo decisions.",
      "Adjust next lesson warm-up to target the weakest stat explicitly.",
      "Use evidence-based rubrics for faster and more consistent approvals.",
    ],
  };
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
    const auth = new GoogleAuth({ credentials, scopes });
    const token = await auth.getAccessToken();
    if (!token) throw new Error("Failed to issue access token from service account JSON.");
    return token;
  }
  const keyFile = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (keyFile) {
    const auth = new GoogleAuth({ keyFilename: keyFile, scopes });
    const token = await auth.getAccessToken();
    if (!token) throw new Error("Failed to issue access token from key file.");
    return token;
  }
  throw new Error("Vertex credentials are missing.");
}

function extractJsonObjectCandidate(text: string): string {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) return text.slice(start, end + 1);
  return text;
}

export async function generateReflectionReport(input: ReflectionInput): Promise<ReflectionResult> {
  const fallback = localReflection(input);
  try {
    const projectId = process.env.VERTEX_PROJECT_ID ?? "";
    const location = process.env.VERTEX_LOCATION ?? "global";
    const model = process.env.VERTEX_MODEL ?? "gemini-3-flash-preview";
    if (!projectId) throw new Error("Missing VERTEX_PROJECT_ID");
    const host = location === "global" ? "aiplatform.googleapis.com" : `${location}-aiplatform.googleapis.com`;
    const endpoint = `https://${host}/v1/projects/${projectId}/locations/${location}/publishers/google/models/${model}:generateContent`;
    const accessToken = await getVertexAccessToken();

    const prompt = `
Generate a short teacher reflection report from class metrics.
Return ONLY JSON:
{
  "summary":"string",
  "actionItems":["3 concise strings"]
}
Metrics:
${JSON.stringify(input, null, 2)}
`;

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
          maxOutputTokens: 1000,
          responseMimeType: "application/json",
        },
      }),
    });
    const responseText = await response.text();
    if (!response.ok) throw new Error(`Vertex failed: ${response.status}`);

    const data = JSON.parse(responseText) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = (data.candidates?.[0]?.content?.parts ?? [])
      .map((part) => (typeof part.text === "string" ? part.text : ""))
      .join("")
      .trim();
    if (!text) throw new Error("Empty reflection output");
    const parsed = JSON.parse(extractJsonObjectCandidate(text)) as Record<string, unknown>;
    const actionItems = Array.isArray(parsed.actionItems)
      ? parsed.actionItems.filter((item): item is string => typeof item === "string").slice(0, 3)
      : fallback.actionItems;
    return {
      source: "vertex",
      fallbackReason: null,
      summary: typeof parsed.summary === "string" ? parsed.summary : fallback.summary,
      actionItems: actionItems.length ? actionItems : fallback.actionItems,
    };
  } catch (error) {
    return {
      ...fallback,
      fallbackReason: error instanceof Error ? error.message : "Unknown reflection error",
    };
  }
}
