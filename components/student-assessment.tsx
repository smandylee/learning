"use client";

import { useMemo, useState } from "react";
import { BookOpen, Shield, Sparkles, Swords } from "lucide-react";
import { SurveyStepper } from "@/components/survey-stepper";
import { ResultsDashboard } from "@/components/results-dashboard";
import { surveyQuestions, type SurveyResponseMap } from "@/lib/survey";
import type { AnalysisResult } from "@/lib/analysis-engine";
import { getRole } from "@/lib/role-session";

interface AnalyzeResponse {
  source: "vertex" | "local-fallback";
  submittedAt: string;
  result: AnalysisResult;
}

interface StudentAssessmentProps {
  selectedClass?: string | null;
  onAssessmentComplete?: (result: AnalysisResult) => void;
}

export function StudentAssessment({
  selectedClass,
  onAssessmentComplete,
}: StudentAssessmentProps) {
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

      const role = getRole();
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-smartlearn-role": role ?? "",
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
      onAssessmentComplete?.(data.result);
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
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <header className="rpg-panel rounded-2xl p-5 backdrop-blur sm:p-8">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-violet-400/40 bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-200">
          <BookOpen className="h-4 w-4" />
          The Scholar&apos;s Quest · Pathfinder Trial
        </div>
        <h1 className="rpg-title-glow text-2xl font-bold text-white sm:text-4xl">
          Adventurer, begin your trial and awaken your Hero Class.
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-300 sm:text-base">
          Complete 8 challenge prompts. The Oracle will decode your learning DNA,
          reveal your Ability Hexagon, and forge a custom quest route for your growth.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/40 bg-cyan-500/10 px-2 py-1 text-cyan-200">
            <Swords className="h-3.5 w-3.5" />
            8 Trials
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-2 py-1 text-emerald-200">
            <Shield className="h-3.5 w-3.5" />
            Class Awakening
          </span>
        </div>
      </header>

      {!analysis ? (
        <SurveyStepper
          questions={surveyQuestions}
          step={step}
          responses={responses}
          onSelect={handleSelect}
          onPrev={() => setStep((prev) => Math.max(prev - 1, 0))}
          onNext={() => setStep((prev) => Math.min(prev + 1, surveyQuestions.length - 1))}
          onSubmit={handleSubmit}
          isSubmitting={isSubmitting}
        />
      ) : (
        <ResultsDashboard
          analysis={analysis.result}
          source={analysis.source}
          payloadJson={payloadJson}
          selectedClass={selectedClass}
        />
      )}

      {error && (
        <p className="rounded-lg border border-rose-400/40 bg-rose-500/10 p-3 text-sm text-rose-200">
          {error}
        </p>
      )}

      <div className="rpg-panel-soft flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 backdrop-blur">
        <p className="text-xs text-slate-300 sm:text-sm">
          Trial logs are preserved so your Oracle report stays consistent across your journey.
        </p>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-2 rounded-lg border border-violet-400/40 bg-violet-500/15 px-4 py-2 text-xs font-semibold text-violet-100 transition hover:bg-violet-500/25 sm:text-sm"
        >
          <Sparkles className="h-4 w-4" />
          Restart Trial
        </button>
      </div>
    </div>
  );
}
