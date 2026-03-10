"use client";

import { CheckCircle2 } from "lucide-react";
import type { SurveyQuestion, SurveyResponseMap } from "@/lib/survey";

interface SurveyStepperProps {
  questions: SurveyQuestion[];
  step: number;
  responses: SurveyResponseMap;
  onSelect: (questionId: string, optionId: string) => void;
  onPrev: () => void;
  onNext: () => void;
  onSubmit: () => void;
  isSubmitting: boolean;
}

export function SurveyStepper({
  questions,
  step,
  responses,
  onSelect,
  onPrev,
  onNext,
  onSubmit,
  isSubmitting,
}: SurveyStepperProps) {
  const current = questions[step];
  const answeredCount = questions.filter((q) => !!responses[q.id]).length;
  const progress = Math.round(((step + 1) / questions.length) * 100);
  const isLast = step === questions.length - 1;
  const selectedOptionId = responses[current.id];

  return (
    <section className="w-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">
          Progress {step + 1}/{questions.length} · {answeredCount} answered
        </p>
        <p className="text-sm font-semibold text-blue-700">{progress}%</p>
      </div>

      <div className="mb-8 h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-blue-600 transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="space-y-3">
        <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
          {current.title}
        </h2>
        <p className="text-sm text-slate-600 sm:text-base">{current.description}</p>
      </div>

      <div className="mt-6 grid gap-3">
        {current.options.map((option) => {
          const selected = selectedOptionId === option.id;
          return (
            <button
              key={option.id}
              type="button"
              className={`flex w-full items-center justify-between rounded-xl border p-4 text-left transition ${
                selected
                  ? "border-blue-600 bg-blue-50 text-blue-900"
                  : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/40"
              }`}
              onClick={() => onSelect(current.id, option.id)}
            >
              <span className="pr-3 text-sm sm:text-base">{option.label}</span>
              {selected && <CheckCircle2 className="h-5 w-5 shrink-0 text-blue-600" />}
            </button>
          );
        })}
      </div>

      <div className="mt-8 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onPrev}
          disabled={step === 0}
          className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Back
        </button>
        {isLast ? (
          <button
            type="button"
            onClick={onSubmit}
            disabled={!selectedOptionId || isSubmitting}
            className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
          >
            {isSubmitting ? "Analyzing with AI..." : "View Analysis Results"}
          </button>
        ) : (
          <button
            type="button"
            onClick={onNext}
            disabled={!selectedOptionId}
            className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            Next
          </button>
        )}
      </div>
    </section>
  );
}
