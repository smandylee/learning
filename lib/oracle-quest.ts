import { GoogleAuth } from "google-auth-library";
import {
  generateDailyQuests,
  toLearnerClass,
  validateQuestPack,
  type LearnerClass,
  type QuestPack,
} from "@/lib/lexicon-engine";

interface QuestOracleConfig {
  projectId: string;
  location: string;
  model: string;
}

interface GenerateQuestInput {
  learnerClass: LearnerClass;
  itemLevel: number;
  dateSeed: string;
}

interface QuestGenerationAttempt {
  temperature: number;
  maxOutputTokens: number;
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

  throw new Error("Vertex credentials are missing. Set GCP_KEY_JSON or GOOGLE_APPLICATION_CREDENTIALS.");
}

function extractJsonObjectCandidate(text: string): string {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) return text.slice(start, end + 1);
  return text;
}

function extractBalancedObjectCandidates(text: string): string[] {
  const results: string[] = [];
  let inString = false;
  let escaped = false;
  let depth = 0;
  let start = -1;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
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
    if (char === "{") {
      if (depth === 0) start = i;
      depth += 1;
      continue;
    }
    if (char === "}") {
      if (depth > 0) depth -= 1;
      if (depth === 0 && start >= 0) {
        results.push(text.slice(start, i + 1));
        start = -1;
      }
    }
  }

  return results;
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

  const closedString = inString ? `${input}"` : input;
  return `${closedString}${"]".repeat(squareOpen)}${"}".repeat(curlyOpen)}`;
}

function stripControlChars(input: string): string {
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, " ");
}

function parseJsonLenient(text: string): Record<string, unknown> {
  const stripped = stripControlChars(text.trim().replace(/^```(?:json)?\s*|\s*```$/gim, ""));
  const balancedCandidates = extractBalancedObjectCandidates(stripped);
  const candidates = [
    stripped,
    extractJsonObjectCandidate(stripped),
    repairTruncatedJson(stripped),
    repairTruncatedJson(extractJsonObjectCandidate(stripped)),
    ...balancedCandidates,
    ...balancedCandidates.map((candidate) => repairTruncatedJson(candidate)),
    repairTruncatedJson(stripped.replace(/[,\s]*$/, "")),
  ];
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as unknown;
      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // try next candidate
    }
  }
  throw new Error("Invalid quest payload: unable to parse model JSON output.");
}

function isRecoverableQuestOutputError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    error.message.includes("Invalid quest payload") ||
    error.message.includes("empty model output") ||
    error.message.includes("Invalid quest pack")
  );
}

function buildQuestPrompt(input: GenerateQuestInput): string {
  return `
You are The Oracle for an English-learning platform.
Create exactly 3 daily quests for one student.
Return ONLY valid JSON.

Required JSON structure:
{
  "generatedAt": "YYYY-MM-DD",
  "learnerClass": "one of 8 classes",
  "itemLevelAtGeneration": number,
  "quests": [
    {
      "id": "string",
      "title": "string",
      "description": "string",
      "difficulty": "Beginner|Intermediate|Advanced",
      "rewardSillang": number,
      "rewardStatPoint": number,
      "rewardStat": "string",
      "mission": {
        "type": "free-writing|keyword-check|multiple-choice",
        "instruction": "string",
        "minWords": number,
        "requiredKeywords": ["string"],
        "quizQuestion": "string",
        "quizOptions": ["string"],
        "quizAnswerIndex": number
      },
      "submission": null,
      "done": false
    }
  ]
}

Rules:
- quests length must be exactly 3.
- Quests must be practical and directly executable by student inside the web app.
- Mix mission.type across the 3 quests (avoid all same type).
- Keep each title under 10 words.
- Keep each description under 20 words.
- Keep mission.instruction under 20 words.
- For free-writing: minWords >= 25.
- For keyword-check: requiredKeywords should include 2-4 English words/phrases.
- For multiple-choice: quizOptions must have exactly 4 options and quizAnswerIndex in [0..3].
- Every quest must target English skill growth (Grammar, Vocabulary, Speaking, Listening, Writing, Confidence).
- mission.instruction must tell student to submit English output.
- Use English only for title/description/instruction/options.
- Avoid generic productivity tasks. Only learning tasks.

Input:
learnerClass=${input.learnerClass}
itemLevel=${input.itemLevel}
dateSeed=${input.dateSeed}
`;
}

function normalizeQuestPayload(
  payload: Record<string, unknown>,
  input: GenerateQuestInput,
): Record<string, unknown> {
  const normalized = { ...payload };
  const fallbackPack = generateDailyQuests(input.learnerClass, input.itemLevel, input.dateSeed);
  const incomingQuests = Array.isArray(normalized.quests) ? normalized.quests : [];

  normalized.generatedAt = input.dateSeed;
  normalized.learnerClass = input.learnerClass;
  normalized.itemLevelAtGeneration = input.itemLevel;

  normalized.quests = fallbackPack.quests.map((fallbackQuest, idx) => {
    const quest = incomingQuests[idx];
    if (typeof quest !== "object" || quest === null) return fallbackQuest;
    const q = { ...(quest as Record<string, unknown>) };

    const missionRaw =
      typeof q.mission === "object" && q.mission !== null
        ? { ...(q.mission as Record<string, unknown>) }
        : {};
    if (typeof missionRaw.requiredKeywords === "string") {
      missionRaw.requiredKeywords = missionRaw.requiredKeywords
        .split(/[,\n]/)
        .map((value) => value.trim())
        .filter(Boolean)
        .slice(0, 4);
    }
    if (typeof missionRaw.quizOptions === "string") {
      const options = missionRaw.quizOptions
        .split(/\s*\d+\.\s*|\n| \| /)
        .map((value) => value.trim())
        .filter(Boolean);
      missionRaw.quizOptions = options.slice(0, 4);
    }

    const rewardSillang =
      typeof q.rewardSillang === "number"
        ? q.rewardSillang
        : Number.parseFloat(String(q.rewardSillang ?? ""));
    const rewardStatPoint =
      typeof q.rewardStatPoint === "number"
        ? q.rewardStatPoint
        : Number.parseFloat(String(q.rewardStatPoint ?? ""));
    const minWords =
      typeof missionRaw.minWords === "number"
        ? missionRaw.minWords
        : Number.parseFloat(String(missionRaw.minWords ?? ""));
    const quizAnswerIndex =
      typeof missionRaw.quizAnswerIndex === "number"
        ? missionRaw.quizAnswerIndex
        : Number.parseFloat(String(missionRaw.quizAnswerIndex ?? ""));

    return {
      ...fallbackQuest,
      id: typeof q.id === "string" && q.id.trim() ? q.id.trim() : fallbackQuest.id,
      title:
        typeof q.title === "string" && q.title.trim()
          ? q.title.trim().slice(0, 100)
          : fallbackQuest.title,
      description:
        typeof q.description === "string" && q.description.trim()
          ? q.description.trim().slice(0, 220)
          : fallbackQuest.description,
      difficulty:
        q.difficulty === "Beginner" || q.difficulty === "Intermediate" || q.difficulty === "Advanced"
          ? q.difficulty
          : fallbackQuest.difficulty,
      rewardSillang: Number.isFinite(rewardSillang) ? Math.max(1, Math.round(rewardSillang)) : fallbackQuest.rewardSillang,
      rewardStatPoint: Number.isFinite(rewardStatPoint)
        ? Math.max(1, Math.round(rewardStatPoint))
        : fallbackQuest.rewardStatPoint,
      rewardStat:
        typeof q.rewardStat === "string" && q.rewardStat.trim()
          ? q.rewardStat.trim()
          : fallbackQuest.rewardStat,
      mission: {
        ...fallbackQuest.mission,
        ...(missionRaw as Record<string, unknown>),
        minWords: Number.isFinite(minWords) ? Math.max(0, Math.round(minWords)) : fallbackQuest.mission.minWords,
        quizAnswerIndex: Number.isFinite(quizAnswerIndex)
          ? Math.max(0, Math.round(quizAnswerIndex))
          : fallbackQuest.mission.quizAnswerIndex,
      },
      submission: null,
      reviewStatus: "not-submitted",
      reviewNote: "",
      reviewedAt: null,
      reviewedBy: null,
      done: false,
    };
  });

  return normalized;
}

async function runVertexQuestGenerationOnce(
  input: GenerateQuestInput,
  config: QuestOracleConfig,
  attempt: QuestGenerationAttempt,
): Promise<QuestPack> {
  const host =
    config.location === "global"
      ? "aiplatform.googleapis.com"
      : `${config.location}-aiplatform.googleapis.com`;
  const endpoint = `https://${host}/v1/projects/${config.projectId}/locations/${config.location}/publishers/google/models/${config.model}:generateContent`;
  const accessToken = await getVertexAccessToken();
  const prompt = buildQuestPrompt(input);

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: attempt.temperature,
        maxOutputTokens: attempt.maxOutputTokens,
        responseMimeType: "application/json",
        responseSchema: {
          type: "object",
          required: ["generatedAt", "learnerClass", "itemLevelAtGeneration", "quests"],
          properties: {
            generatedAt: { type: "string" },
            learnerClass: { type: "string" },
            itemLevelAtGeneration: { type: "number" },
            quests: {
              type: "array",
              minItems: 3,
              maxItems: 3,
              items: {
                type: "object",
                required: [
                  "id",
                  "title",
                  "description",
                  "difficulty",
                  "rewardSillang",
                  "rewardStatPoint",
                  "rewardStat",
                  "mission",
                  "done",
                ],
                properties: {
                  id: { type: "string" },
                  title: { type: "string" },
                  description: { type: "string" },
                  difficulty: { type: "string" },
                  rewardSillang: { type: "number" },
                  rewardStatPoint: { type: "number" },
                  rewardStat: { type: "string" },
                  mission: {
                    type: "object",
                    required: [
                      "type",
                      "instruction",
                      "minWords",
                      "requiredKeywords",
                      "quizQuestion",
                      "quizOptions",
                      "quizAnswerIndex",
                    ],
                    properties: {
                      type: { type: "string" },
                      instruction: { type: "string" },
                      minWords: { type: "number" },
                      requiredKeywords: {
                        type: "array",
                        items: { type: "string" },
                      },
                      quizQuestion: { type: "string" },
                      quizOptions: {
                        type: "array",
                        items: { type: "string" },
                      },
                      quizAnswerIndex: { type: "number" },
                    },
                  },
                  done: { type: "boolean" },
                },
              },
            },
          },
        },
      },
    }),
  });

  const responseText = await response.text();
  if (!response.ok) {
    throw new Error(`Quest generation failed: ${response.status} ${responseText.slice(0, 200)}`);
  }

  let data: {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  try {
    data = JSON.parse(responseText) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
  } catch {
    throw new Error(`Invalid quest payload: non-JSON Vertex envelope. snippet=${responseText.slice(0, 220)}`);
  }

  const candidateTexts = (data.candidates ?? [])
    .map((candidate) =>
      (candidate.content?.parts ?? [])
        .map((part) => (typeof part.text === "string" ? part.text : ""))
        .join("")
        .trim(),
    )
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  if (!candidateTexts.length) {
    throw new Error("Quest generation failed: empty model output.");
  }

  let parseErrorSnippet = candidateTexts[0]?.slice(0, 220) ?? "";
  for (const text of candidateTexts) {
    try {
      const parsed = parseJsonLenient(text);
      const normalized = normalizeQuestPayload(parsed, input);
      const validated = validateQuestPack(normalized);
      return {
        ...validated,
        learnerClass: toLearnerClass(validated.learnerClass),
        generatedAt: input.dateSeed,
        itemLevelAtGeneration: input.itemLevel,
      };
    } catch (error) {
      parseErrorSnippet = text.slice(0, 220);
      if (!isRecoverableQuestOutputError(error)) {
        throw error;
      }
    }
  }

  throw new Error(
    `Invalid quest payload: unable to parse model JSON output. snippet=${parseErrorSnippet}`,
  );
}

export async function runVertexQuestGeneration(input: GenerateQuestInput): Promise<QuestPack> {
  const config: QuestOracleConfig = {
    projectId: process.env.VERTEX_PROJECT_ID ?? "",
    location: process.env.VERTEX_LOCATION ?? "global",
    model: process.env.VERTEX_MODEL ?? "gemini-3-flash-preview",
  };
  if (!config.projectId) {
    throw new Error("Vertex configuration is missing: VERTEX_PROJECT_ID");
  }
  const attempts: QuestGenerationAttempt[] = [
    { temperature: 0.35, maxOutputTokens: 1700 },
    { temperature: 0.25, maxOutputTokens: 1500 },
    { temperature: 0.15, maxOutputTokens: 1300 },
  ];
  let lastError: Error | null = null;
  for (const attempt of attempts) {
    try {
      return await runVertexQuestGenerationOnce(input, config, attempt);
    } catch (error) {
      lastError =
        error instanceof Error ? error : new Error("Unknown quest generation error in retry.");
    }
  }
  if (lastError && isRecoverableQuestOutputError(lastError)) {
    // Keep UX stable when Oracle output is truncated/malformed.
    return generateDailyQuests(input.learnerClass, input.itemLevel, input.dateSeed);
  }
  throw (lastError ?? new Error("Quest generation failed after retries."));
}

export async function generateQuestWithFallback(input: GenerateQuestInput): Promise<{
  source: "vertex" | "local-fallback";
  pack: QuestPack;
  fallbackReason?: string;
}> {
  try {
    const pack = await runVertexQuestGeneration(input);
    return { source: "vertex", pack };
  } catch (error) {
    const fallbackReason = error instanceof Error ? error.message : "Unknown Vertex quest error";
    console.error("Quest Oracle failed, using local fallback:", fallbackReason);
    const pack = generateDailyQuests(input.learnerClass, input.itemLevel, input.dateSeed);
    return { source: "local-fallback", pack, fallbackReason };
  }
}
