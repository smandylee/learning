export type LearningDimension =
  | "visual"
  | "logical"
  | "active"
  | "confidence"
  | "knowledge";

export interface SurveyOption {
  id: string;
  label: string;
  score: number;
}

export interface SurveyQuestion {
  id: string;
  title: string;
  description: string;
  dimension: LearningDimension;
  options: SurveyOption[];
}

export type SurveyResponseMap = Record<string, string>;

export const surveyQuestions: SurveyQuestion[] = [
  {
    id: "q1",
    title: "What feels most comfortable when learning a new concept?",
    description: "Choose the option that best matches your usual study style.",
    dimension: "visual",
    options: [
      { id: "q1_a", label: "I understand structure through diagrams and mind maps", score: 5 },
      { id: "q1_b", label: "I prefer reading concise summaries first", score: 4 },
      { id: "q1_c", label: "I learn best by following examples", score: 3 },
      { id: "q1_d", label: "I do not have a clear method yet", score: 2 },
    ],
  },
  {
    id: "q2",
    title: "What do you usually do first when solving a problem?",
    description: "This question focuses on your process, not just the final answer.",
    dimension: "logical",
    options: [
      { id: "q2_a", label: "I organize the conditions and create a solution order", score: 5 },
      { id: "q2_b", label: "I compare with similar problems I have seen", score: 4 },
      { id: "q2_c", label: "I start trying and discover patterns along the way", score: 3 },
      { id: "q2_d", label: "I often struggle to begin", score: 2 },
    ],
  },
  {
    id: "q3",
    title: "When do you feel most focused during class?",
    description: "This helps us understand your activity and engagement style.",
    dimension: "active",
    options: [
      { id: "q3_a", label: "When I actively participate in discussions or hands-on tasks", score: 5 },
      { id: "q3_b", label: "When there are quizzes or challenge missions", score: 4 },
      { id: "q3_c", label: "When I listen and take notes", score: 3 },
      { id: "q3_d", label: "I am still figuring out my focus pattern", score: 2 },
    ],
  },
  {
    id: "q4",
    title: "How would you rate your current understanding of this subject?",
    description: "This captures your current level through self-assessment.",
    dimension: "knowledge",
    options: [
      { id: "q4_a", label: "I can explain the core concepts clearly", score: 5 },
      { id: "q4_b", label: "I understand the basics but struggle with application", score: 4 },
      { id: "q4_c", label: "I know the terms but cannot connect them well", score: 3 },
      { id: "q4_d", label: "I want to rebuild from the fundamentals", score: 2 },
    ],
  },
  {
    id: "q5",
    title: "What do you usually do when you get stuck on a difficult topic?",
    description: "This checks your recovery strategy and learning resilience.",
    dimension: "confidence",
    options: [
      { id: "q5_a", label: "I break down the cause and restart with smaller goals", score: 5 },
      { id: "q5_b", label: "I look for another explanation through books, videos, or questions", score: 4 },
      { id: "q5_c", label: "I pause and return to it later", score: 3 },
      { id: "q5_d", label: "I often give up and move to the next topic", score: 2 },
    ],
  },
  {
    id: "q6",
    title: "Which review method works best for you?",
    description: "This rechecks your learning preference for consistency.",
    dimension: "visual",
    options: [
      { id: "q6_a", label: "Color-coded notes and concept mapping", score: 5 },
      { id: "q6_b", label: "Condense key points into one page", score: 4 },
      { id: "q6_c", label: "Repeat through problem-solving practice", score: 3 },
      { id: "q6_d", label: "I do not have a regular review routine yet", score: 2 },
    ],
  },
  {
    id: "q7",
    title: "What is your usual pattern when exam prep begins?",
    description: "This measures your planning and logical execution style.",
    dimension: "logical",
    options: [
      { id: "q7_a", label: "I create a reverse timeline and follow it step by step", score: 5 },
      { id: "q7_b", label: "I prioritize high-impact chapters first", score: 4 },
      { id: "q7_c", label: "I start with chapters I feel familiar with", score: 3 },
      { id: "q7_d", label: "I tend to cram at the last minute", score: 2 },
    ],
  },
  {
    id: "q8",
    title: "How do you feel about asking questions or requesting help?",
    description: "This helps estimate your learning confidence and collaborative mindset.",
    dimension: "confidence",
    options: [
      { id: "q8_a", label: "I ask quickly when needed and seek feedback", score: 5 },
      { id: "q8_b", label: "I try on my own first, then ask if needed", score: 4 },
      { id: "q8_c", label: "Asking questions still feels a bit uncomfortable", score: 3 },
      { id: "q8_d", label: "I rarely ask and try to solve everything alone", score: 2 },
    ],
  },
];
