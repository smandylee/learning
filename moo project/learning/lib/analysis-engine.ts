import {
  type LearningDimension,
  type SurveyQuestion,
  type SurveyResponseMap,
} from "@/lib/survey";

export interface RadarPoint {
  subject: string;
  score: number;
  fullMark: number;
}

export interface LearningRoadmapStep {
  stage: string;
  goal: string;
  actionItems: string[];
}

export interface AnalysisResult {
  coreSoul: string;
  resonanceMessage: string;
  strengths: string[];
  growthEdges: string[];
  practicalInsights: string[];
  radarData: RadarPoint[];
  roadmap: LearningRoadmapStep[];
}

export interface AnalysisPayload {
  responses: SurveyResponseMap;
}

const dimensionLabels: Record<LearningDimension, string> = {
  visual: "Visual Understanding",
  logical: "Logical Structuring",
  active: "Action Engagement",
  confidence: "Learning Confidence",
  knowledge: "Current Knowledge",
};

export function findMissingAnswers(
  questions: SurveyQuestion[],
  responses: SurveyResponseMap,
): string[] {
  return questions
    .filter((question) => !responses[question.id])
    .map((question) => question.id);
}

function getDimensionAverages(
  questions: SurveyQuestion[],
  responses: SurveyResponseMap,
): Record<LearningDimension, number> {
  // Normalize each dimension score to 100 for chart and roadmap reuse.
  const totals: Record<LearningDimension, { sum: number; count: number }> = {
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

    totals[question.dimension].sum += selectedOption.score;
    totals[question.dimension].count += 1;
  }

  const averages = {} as Record<LearningDimension, number>;
  for (const [dimension, metric] of Object.entries(totals) as [
    LearningDimension,
    { sum: number; count: number },
  ][]) {
    averages[dimension] =
      metric.count === 0 ? 0 : Math.round((metric.sum / metric.count) * 20);
  }

  return averages;
}

function buildCoreSoul(scores: Record<LearningDimension, number>): string {
  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [first, second] = sorted;
  const leadDimension = first[0] as LearningDimension;
  const supportDimension = second[0] as LearningDimension;

  const pairKey = `${leadDimension}-${supportDimension}`;
  const dictionary: Record<string, string> = {
    "visual-logical": "Pattern Architect",
    "logical-knowledge": "Deep Strategist",
    "active-confidence": "Momentum Builder",
    "knowledge-logical": "Precision Scholar",
    "visual-active": "Creative Explorer",
  };

  return dictionary[pairKey] ?? "Adaptive Learner";
}

export function analyzeSurvey(
  questions: SurveyQuestion[],
  responses: SurveyResponseMap,
): AnalysisResult {
  // Block analysis when required answers are missing to preserve reliability.
  const missing = findMissingAnswers(questions, responses);
  if (missing.length > 0) {
    throw new Error(`Missing responses: ${missing.join(", ")}`);
  }

  const scores = getDimensionAverages(questions, responses);
  const coreSoul = buildCoreSoul(scores);

  const sortedByScore = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const top = sortedByScore[0] as [LearningDimension, number];
  const lowest = sortedByScore[sortedByScore.length - 1] as [
    LearningDimension,
    number,
  ];

  const resonanceMessage = `Your Core Soul is ${coreSoul}. Your ${dimensionLabels[top[0]]} stands out strongly, showing strong potential to design and sustain your own learning flow.`;

  const strengths = [
    `Your ${dimensionLabels[top[0]]} score (${top[1]}) is high, which suggests strong ability to restructure concepts in your own way.`,
    "You tend to seek meaning and context instead of relying only on memorization.",
    "With a bit more structure in your routine, your short-term progress can accelerate significantly.",
  ];

  const growthEdges = [
    `${dimensionLabels[lowest[0]]} (${lowest[1]}) is your key growth edge right now.`,
    "Increasing feedback loops to at least twice per week can reduce plateau periods.",
    "A 7:3 mix of applied problems and concept consolidation can improve retention.",
  ];

  const practicalInsights = [
    "Start each study session with a strength area for the first 20 minutes to enter focus faster.",
    "Break weak areas into 15-minute micro-sessions to reduce mental load.",
    "Keep a one-line log of why you got stuck to improve next-week strategy updates.",
  ];

  const radarData: RadarPoint[] = (
    Object.keys(scores) as LearningDimension[]
  ).map((dimension) => ({
    subject: dimensionLabels[dimension],
    score: scores[dimension],
    fullMark: 100,
  }));

  const roadmap: LearningRoadmapStep[] = [
    {
      stage: "Stage 1: Foundation Alignment (Weeks 1-2)",
      goal: "Stabilize your learning rhythm and lower entry friction.",
      actionItems: [
        "Anchor a daily 25-minute focus block plus a 5-minute reflection.",
        "Use a two-block sequence: start with strengths, then move to growth edges.",
        "Request questions or feedback at least twice per week.",
      ],
    },
    {
      stage: "Stage 2: Applied Expansion (Weeks 3-5)",
      goal: "Strengthen problem-solving power and transfer learning ability.",
      actionItems: [
        "Solve applied tasks three times per week and label mistake causes by type.",
        "Compress concept summaries into one page and restate them in your own words.",
        "Run a 10-minute mini-review session with a learning partner.",
      ],
    },
    {
      stage: "Stage 3: Self-Directed Mastery (Week 6+)",
      goal: "Transition into a goal-driven learning architect.",
      actionItems: [
        "Set monthly goals and track weekly performance metrics.",
        "Automate reinforcement loops until weak-dimension indicators stay above 60.",
        "Record outcomes in a short portfolio format to build evidence of growth.",
      ],
    },
  ];

  return {
    coreSoul,
    resonanceMessage,
    strengths,
    growthEdges,
    practicalInsights,
    radarData,
    roadmap,
  };
}

export async function analyzeWithFallback(
  questions: SurveyQuestion[],
  responses: SurveyResponseMap,
  cloudAnalyzer: (() => Promise<AnalysisResult>) | null,
): Promise<{ result: AnalysisResult; source: "vertex" | "local-fallback" }> {
  // Prevent user disruption by preserving output under Vertex/network failures.
  if (!cloudAnalyzer) {
    return {
      result: analyzeSurvey(questions, responses),
      source: "local-fallback",
    };
  }

  try {
    const result = await cloudAnalyzer();
    return { result, source: "vertex" };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[analyzeWithFallback] Vertex failed, using local fallback: ${message}`);
    return {
      result: analyzeSurvey(questions, responses),
      source: "local-fallback",
    };
  }
}
