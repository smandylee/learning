"use client";

import { useMemo, useState } from "react";
import { BookOpen, Sparkles } from "lucide-react";
import { SurveyStepper } from "@/components/survey-stepper";
import { ResultsDashboard } from "@/components/results-dashboard";
import { surveyQuestions, type SurveyResponseMap } from "@/lib/survey";
import type { AnalysisResult } from "@/lib/analysis-engine";

interface AnalyzeResponse {
  source: "vertex" | "local-fallback";
  submittedAt: string;
  result: AnalysisResult;
}

export default function Home() {
  const [step, setStep] = useState(0);
  const [responses, setResponses] = useState<SurveyResponseMap>({});
  const [analysis, setAnalysis] = useState<AnalyzeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const payloadJson = useMemo(
    () => JSON.stringify({ responses }, null, 2),
    [responses],
  );

  const handleSelect = (questionId: string, optionId: string) => {
    setResponses((prev) => ({
      ...prev,
      [questionId]: optionId,
    }));
  };

  const handleSubmit = async () => {
    try {
      setError(null);
      setIsSubmitting(true);

      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ responses }),
      });

      if (!response.ok) {
        const errorData = (await response.json()) as {
          error?: string;
          missing?: string[];
        };
        const missingText = errorData.missing?.length
          ? ` (${errorData.missing.join(", ")})`
          : "";
        throw new Error((errorData.error ?? "Failed to request analysis") + missingText);
      }

      const data = (await response.json()) as AnalyzeResponse;
      setAnalysis(data);
      localStorage.setItem(
        "smartlearn.latestSurvey",
        JSON.stringify({ payload: { responses }, data }, null, 2),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setStep(0);
    setResponses({});
    setAnalysis(null);
    setError(null);
  };

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-blue-50 px-4 py-10 sm:px-6">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800">
            <BookOpen className="h-4 w-4" />
            SmartLearn AI · Learning Diagnostic Survey
          </div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-4xl">
            Discover your learning style with a quick, friendly start.
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base">
            Answer 8 lightweight questions to map your learning preferences and
            current level. Your results are translated into empathetic analysis
            and a personalized learning roadmap.
          </p>
        </header>

        {!analysis ? (
          <SurveyStepper
            questions={surveyQuestions}
            step={step}
            responses={responses}
            onSelect={handleSelect}
            onPrev={() => setStep((prev) => Math.max(prev - 1, 0))}
            onNext={() =>
              setStep((prev) => Math.min(prev + 1, surveyQuestions.length - 1))
            }
            onSubmit={handleSubmit}
            isSubmitting={isSubmitting}
          />
        ) : (
          <ResultsDashboard
            analysis={analysis.result}
            source={analysis.source}
            payloadJson={payloadJson}
          />
        )}

        {error && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500 sm:text-sm">
            Every response is stored as structured JSON for human-centered analysis.
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-700 sm:text-sm"
          >
            <Sparkles className="h-4 w-4" />
            Start New Assessment
          </button>
        </div>
      </div>
    </main>
  );
}
