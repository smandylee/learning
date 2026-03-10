import { NextResponse } from "next/server";
import { analyzeWithFallback, findMissingAnswers } from "@/lib/analysis-engine";
import { surveyQuestions, type SurveyResponseMap } from "@/lib/survey";
import { runVertexAnalysis } from "@/lib/vertex";

interface AnalyzeRequestBody {
  responses?: SurveyResponseMap;
}

function findInvalidAnswers(responses: SurveyResponseMap): string[] {
  return surveyQuestions
    .filter((question) => {
      const selected = responses[question.id];
      if (!selected) return false;
      return !question.options.some((option) => option.id === selected);
    })
    .map((question) => question.id);
}

export async function POST(request: Request) {
  const roleHeader = request.headers.get("x-smartlearn-role");
  if (roleHeader !== "student") {
    return NextResponse.json(
      { error: "Only student role can request analysis in this prototype stage." },
      { status: 403 },
    );
  }

  let body: AnalyzeRequestBody;
  try {
    body = (await request.json()) as AnalyzeRequestBody;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 },
    );
  }

  const responses = body.responses;

  if (!responses || typeof responses !== "object" || Array.isArray(responses)) {
    return NextResponse.json(
      { error: "No response payload was provided." },
      { status: 400 },
    );
  }

  const missing = findMissingAnswers(surveyQuestions, responses);
  if (missing.length > 0) {
    return NextResponse.json(
      { error: "Some survey questions are unanswered.", missing },
      { status: 400 },
    );
  }

  const invalid = findInvalidAnswers(responses);
  if (invalid.length > 0) {
    return NextResponse.json(
      { error: "Some answers include invalid option IDs.", invalid },
      { status: 400 },
    );
  }

  const { result, source } = await analyzeWithFallback(
    surveyQuestions,
    responses,
    async () => runVertexAnalysis(surveyQuestions, responses),
  );

  return NextResponse.json({
    source,
    submittedAt: new Date().toISOString(),
    result,
  });
}
