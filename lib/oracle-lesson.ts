import { GoogleAuth } from "google-auth-library";

export interface LessonDraftInput {
  topic: string;
  level: string;
  durationMinutes: number;
}

export interface LessonDraftResult {
  source: "vertex" | "local-fallback";
  fallbackReason: string | null;
  title: string;
  objectives: string[];
  activities: string[];
  assessment: string[];
}

function localLessonDraft(input: LessonDraftInput): LessonDraftResult {
  return {
    source: "local-fallback",
    fallbackReason: "Using local template draft.",
    title: `${input.topic} Interactive Lesson`,
    objectives: [
      `Use target expressions in ${input.topic} with confidence.`,
      "Identify and fix common grammar mistakes in context.",
      "Collaborate in pairs to produce one final speaking output.",
    ],
    activities: [
      "Warm-up: 5-minute prompt discussion with sentence stems.",
      "Guided practice: role-play cards with rotating partners.",
      "Evidence task: submit a short speaking script and peer feedback.",
    ],
    assessment: [
      "Checklist rubric: fluency, accuracy, and task completion.",
      "Exit ticket: 3-sentence reflection on strongest/weakest point.",
      "Teacher intervention note for students needing reteach.",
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

function readStringArray(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) return fallback;
  const normalized = value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
  return normalized.length ? normalized : fallback;
}

export async function generateLessonDraft(input: LessonDraftInput): Promise<LessonDraftResult> {
  const fallback = localLessonDraft(input);
  try {
    const projectId = process.env.VERTEX_PROJECT_ID ?? "";
    const location = process.env.VERTEX_LOCATION ?? "global";
    const model = process.env.VERTEX_MODEL ?? "gemini-3-flash-preview";
    if (!projectId) throw new Error("Missing VERTEX_PROJECT_ID");

    const host = location === "global" ? "aiplatform.googleapis.com" : `${location}-aiplatform.googleapis.com`;
    const endpoint = `https://${host}/v1/projects/${projectId}/locations/${location}/publishers/google/models/${model}:generateContent`;
    const accessToken = await getVertexAccessToken();

    const prompt = `
Create a lesson scenario draft for teachers. Return ONLY JSON:
{
  "title":"string",
  "objectives":["3 bullet strings"],
  "activities":["3 bullet strings"],
  "assessment":["3 bullet strings"]
}
Topic: ${input.topic}
Level: ${input.level}
Duration: ${input.durationMinutes} minutes
Requirements:
- Practical and student-centered
- Include interactive and evidence-based tasks
- Keep each bullet concise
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
          maxOutputTokens: 1200,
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
    if (!text) throw new Error("Empty lesson draft output");

    const parsed = JSON.parse(extractJsonObjectCandidate(text)) as Record<string, unknown>;
    return {
      source: "vertex",
      fallbackReason: null,
      title: typeof parsed.title === "string" ? parsed.title : fallback.title,
      objectives: readStringArray(parsed.objectives, fallback.objectives),
      activities: readStringArray(parsed.activities, fallback.activities),
      assessment: readStringArray(parsed.assessment, fallback.assessment),
    };
  } catch (error) {
    return {
      ...fallback,
      fallbackReason: error instanceof Error ? error.message : "Unknown lesson draft error",
    };
  }
}
