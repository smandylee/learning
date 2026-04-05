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

type ArchetypeId =
  | "Syntax Mage"
  | "Verbal Knight"
  | "Etymology Sage"
  | "Inquisitor"
  | "Creative Bard"
  | "Chronomancer"
  | "Ranger"
  | "Foundation Alchemist";

interface ArchetypeTemplate {
  id: ArchetypeId;
  resonance: string;
  strengths: string[];
  growthEdges: string[];
  tasks: string[];
  roadmapGoals: [string, string, string];
}

const archetypeTemplates: Record<ArchetypeId, ArchetypeTemplate> = {
  "Syntax Mage": {
    id: "Syntax Mage",
    resonance:
      "You organize information visually and logically, which helps you build stable understanding quickly.",
    strengths: [
      "You connect concepts through patterns and structure.",
      "You can explain complex ideas with clear flow.",
      "You adapt study plans based on what works.",
    ],
    growthEdges: [
      "You may over-plan and delay execution when tasks are unclear.",
      "Practice short action cycles to convert planning into output.",
      "Increase quick feedback loops during problem solving.",
    ],
    tasks: [
      "Build a one-page concept map before solving new question sets.",
      "Run a 15-minute timed drill and note one pattern you missed.",
      "Teach one topic back in 3 bullet points after each session.",
    ],
    roadmapGoals: [
      "Convert concept maps into faster problem execution.",
      "Expand transfer ability across mixed question types.",
      "Lead your own weekly review and optimization cycle.",
    ],
  },
  "Etymology Sage": {
    id: "Etymology Sage",
    resonance:
      "You learn best through deep logic and conceptual layering, giving you long-term mastery potential.",
    strengths: [
      "You build durable understanding rather than short-term memorization.",
      "You analyze cause and effect in learning errors well.",
      "You are strong at designing structured revision plans.",
    ],
    growthEdges: [
      "You can spend too long in analysis before practice.",
      "Increase applied practice frequency to improve speed.",
      "Use smaller milestones to prevent cognitive overload.",
    ],
    tasks: [
      "Solve 3 applied problems and tag each error type.",
      "Write a 5-line concept summary from memory after study.",
      "Do one quick oral explanation without notes each day.",
    ],
    roadmapGoals: [
      "Balance deep study with regular applied output.",
      "Strengthen speed and decision-making under time limits.",
      "Sustain mastery with weekly performance checkpoints.",
    ],
  },
  "Verbal Knight": {
    id: "Verbal Knight",
    resonance:
      "You gain strength from action and confidence, and your growth accelerates when momentum is maintained.",
    strengths: [
      "You engage actively and respond well to challenge-based tasks.",
      "You recover quickly from setbacks when goals are clear.",
      "You can keep consistent energy in short focused sprints.",
    ],
    growthEdges: [
      "Without structure, your effort can scatter across topics.",
      "Use fixed routines to stabilize performance quality.",
      "Track weekly evidence to keep momentum objective.",
    ],
    tasks: [
      "Start each day with one 20-minute challenge block.",
      "Complete 2 review checkpoints per week with a peer or teacher.",
      "Log one win and one blocker after each study session.",
    ],
    roadmapGoals: [
      "Stabilize routine while preserving high engagement.",
      "Improve consistency across weak dimensions.",
      "Turn momentum into sustainable independent growth.",
    ],
  },
  Inquisitor: {
    id: "Inquisitor",
    resonance:
      "You prioritize accuracy and depth, making you strong at refining understanding to a high standard.",
    strengths: [
      "You detect subtle mistakes and correct them carefully.",
      "You build strong conceptual precision in core topics.",
      "You maintain quality even in complex tasks.",
    ],
    growthEdges: [
      "Perfection bias can reduce output quantity and speed.",
      "Adopt time-boxing to avoid over-polishing.",
      "Use staged completion: draft first, refine second.",
    ],
    tasks: [
      "Time-box one task to 25 minutes and submit a first draft.",
      "Review only top-3 recurring mistakes instead of all errors.",
      "Finish one mixed mini-set before deep correction.",
    ],
    roadmapGoals: [
      "Maintain quality while improving execution speed.",
      "Reduce perfection friction in daily assignments.",
      "Achieve balanced performance across depth and pace.",
    ],
  },
  "Creative Bard": {
    id: "Creative Bard",
    resonance:
      "You learn by exploring examples and experimentation, which supports flexible and creative problem solving.",
    strengths: [
      "You discover new approaches through active exploration.",
      "You adapt quickly to unfamiliar task formats.",
      "You connect ideas from different contexts effectively.",
    ],
    growthEdges: [
      "Exploration without structure can hurt retention.",
      "Add lightweight routines to anchor your discoveries.",
      "Summarize key takeaways after each experiment.",
    ],
    tasks: [
      "Try two different solving approaches for one problem.",
      "Capture one reusable pattern in your own notebook daily.",
      "End sessions with a 3-line summary of what worked.",
    ],
    roadmapGoals: [
      "Preserve creativity while improving consistency.",
      "Translate discoveries into repeatable study methods.",
      "Build a personal strategy library by topic.",
    ],
  },
  Chronomancer: {
    id: "Chronomancer",
    resonance:
      "You combine reflection with planning, giving you strong potential to self-correct and grow steadily.",
    strengths: [
      "You notice learning bottlenecks and adjust proactively.",
      "You use reflection to improve next-session quality.",
      "You maintain thoughtful and deliberate study habits.",
    ],
    growthEdges: [
      "Reflection can become passive if not tied to execution.",
      "Turn each reflection into one concrete action.",
      "Keep action size small to ensure completion.",
    ],
    tasks: [
      "Write one reflection and one action item after every session.",
      "Set a weekly study plan with 3 must-do blocks.",
      "Review completion rate every Sunday and adjust next week.",
    ],
    roadmapGoals: [
      "Link reflection directly to measurable execution.",
      "Increase weekly completion consistency.",
      "Establish a self-managed improvement cycle.",
    ],
  },
  Ranger: {
    id: "Ranger",
    resonance:
      "You progress through consistency and incremental improvement, which is powerful for long-term growth.",
    strengths: [
      "You can sustain effort even without dramatic motivation swings.",
      "You respond well to routine and repeated practice.",
      "You improve gradually with disciplined tracking.",
    ],
    growthEdges: [
      "Progress can plateau if challenge level stays constant.",
      "Introduce slightly harder tasks each week.",
      "Use visible metrics to keep progress motivating.",
    ],
    tasks: [
      "Complete one fixed daily block at the same time.",
      "Increase difficulty by one step every 3 study days.",
      "Track weekly score trends and highlight one improvement.",
    ],
    roadmapGoals: [
      "Strengthen baseline consistency in all dimensions.",
      "Avoid plateaus through controlled difficulty progression.",
      "Reach self-directed weekly planning confidence.",
    ],
  },
  "Foundation Alchemist": {
    id: "Foundation Alchemist",
    resonance:
      "You are in a rebuilding phase, and this is a strong starting point for stable, confidence-led growth.",
    strengths: [
      "You are willing to reset fundamentals instead of forcing shortcuts.",
      "You can improve quickly with guided structure.",
      "You benefit strongly from small and frequent wins.",
    ],
    growthEdges: [
      "Low confidence can block consistent execution.",
      "Start with short, guaranteed-completion tasks.",
      "Increase support and feedback frequency early.",
    ],
    tasks: [
      "Do one 15-minute foundation review block daily.",
      "Ask one clarification question in each study cycle.",
      "Record one completed micro-goal every day.",
    ],
    roadmapGoals: [
      "Rebuild confidence through reliable small wins.",
      "Stabilize fundamentals across key knowledge areas.",
      "Transition from guided to independent practice.",
    ],
  },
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

function resolveArchetype(
  scores: Record<LearningDimension, number>,
): ArchetypeTemplate {
  const lowConfidence = scores.confidence < 45;
  const lowKnowledge = scores.knowledge < 45;
  const highActive = scores.active >= 70;
  const highVisual = scores.visual >= 70;
  const highLogical = scores.logical >= 70;
  const highKnowledge = scores.knowledge >= 70;

  if (lowConfidence && lowKnowledge) return archetypeTemplates["Foundation Alchemist"];
  if (highActive && scores.confidence >= 65) return archetypeTemplates["Verbal Knight"];
  if (highVisual && highLogical) return archetypeTemplates["Syntax Mage"];
  if (highLogical && highKnowledge) return archetypeTemplates["Etymology Sage"];
  if (scores.knowledge >= 75 && scores.logical >= 60 && scores.active < 55) {
    return archetypeTemplates["Inquisitor"];
  }
  if (highVisual && highActive) return archetypeTemplates["Creative Bard"];
  if (scores.confidence >= 60 && scores.visual >= 60) {
    return archetypeTemplates["Chronomancer"];
  }
  return archetypeTemplates["Ranger"];
}

function buildCoreSoul(scores: Record<LearningDimension, number>): ArchetypeTemplate {
  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [first, second] = sorted;
  const leadDimension = first[0] as LearningDimension;
  const supportDimension = second[0] as LearningDimension;

  const pairHint = `${leadDimension}-${supportDimension}`;
  const fromPair: Partial<Record<string, ArchetypeId>> = {
    "visual-logical": "Syntax Mage",
    "logical-knowledge": "Etymology Sage",
    "active-confidence": "Verbal Knight",
    "knowledge-logical": "Inquisitor",
    "visual-active": "Creative Bard",
    "logical-confidence": "Chronomancer",
    "knowledge-confidence": "Ranger",
  };

  const hinted = fromPair[pairHint];
  if (hinted) return archetypeTemplates[hinted];
  return resolveArchetype(scores);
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
  const archetype = buildCoreSoul(scores);

  const sortedByScore = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const top = sortedByScore[0] as [LearningDimension, number];
  const lowest = sortedByScore[sortedByScore.length - 1] as [
    LearningDimension,
    number,
  ];

  const resonanceMessage = `Your Core Soul is ${archetype.id}. ${archetype.resonance} Your ${dimensionLabels[top[0]]} is currently your strongest signal.`;

  const strengths = [
    `Your ${dimensionLabels[top[0]]} score (${top[1]}) is currently your lead advantage.`,
    ...archetype.strengths,
  ];

  const growthEdges = [
    `${dimensionLabels[lowest[0]]} (${lowest[1]}) is your key growth edge right now.`,
    ...archetype.growthEdges,
  ];

  const practicalInsights = archetype.tasks;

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
      goal: archetype.roadmapGoals[0],
      actionItems: [
        archetype.tasks[0] ?? "Anchor a daily 25-minute focus block plus a 5-minute reflection.",
        "Use a two-block sequence: start with strengths, then move to growth edges.",
        "Request questions or feedback at least twice per week.",
      ],
    },
    {
      stage: "Stage 2: Applied Expansion (Weeks 3-5)",
      goal: archetype.roadmapGoals[1],
      actionItems: [
        archetype.tasks[1] ?? "Solve applied tasks three times per week and label mistake causes by type.",
        "Compress concept summaries into one page and restate them in your own words.",
        "Run a 10-minute mini-review session with a learning partner.",
      ],
    },
    {
      stage: "Stage 3: Self-Directed Mastery (Week 6+)",
      goal: archetype.roadmapGoals[2],
      actionItems: [
        archetype.tasks[2] ?? "Set monthly goals and track weekly performance metrics.",
        "Automate reinforcement loops until weak-dimension indicators stay above 60.",
        "Record outcomes in a short portfolio format to build evidence of growth.",
      ],
    },
  ];

  return {
    coreSoul: archetype.id,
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
