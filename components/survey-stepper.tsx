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
    <section className="rpg-panel w-full rounded-2xl p-5 backdrop-blur sm:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-300">
          Trial {step + 1}/{questions.length} · {answeredCount} solved
        </p>
        <p className="text-sm font-semibold text-cyan-300">EXP Sync {progress}%</p>
      </div>

      <div className="mb-8 h-2 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="space-y-3">
        <h2 className="text-xl font-bold text-white sm:text-2xl">
          {current.title}
        </h2>
        <p className="text-sm text-slate-300 sm:text-base">{current.description}</p>
      </div>

      <div className="mt-6 grid gap-3">
        {current.options.map((option, idx) => {
          const selected = selectedOptionId === option.id;
          return (
            <button
              key={option.id}
              type="button"
              className={`flex w-full items-center justify-between rounded-xl border p-4 text-left transition ${
                selected
                  ? "border-cyan-400 bg-cyan-500/15 text-cyan-100"
                  : "border-slate-700 bg-slate-900 text-slate-200 hover:border-violet-400 hover:bg-violet-500/10"
              }`}
              onClick={() => onSelect(current.id, option.id)}
            >
              <span className="inline-flex items-center gap-2 pr-3 text-sm sm:text-base">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-slate-600 text-xs font-bold text-cyan-200">
                  {String.fromCharCode(65 + idx)}
                </span>
                {option.label}
              </span>
              {selected && <CheckCircle2 className="h-5 w-5 shrink-0 text-cyan-300" />}
            </button>
          );
        })}
      </div>

      <div className="mt-8 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onPrev}
          disabled={step === 0}
          className="rounded-lg border border-slate-600 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Previous Trial
        </button>
        {isLast ? (
          <button
            type="button"
            onClick={onSubmit}
            disabled={!selectedOptionId || isSubmitting}
            className="rounded-lg bg-gradient-to-r from-cyan-500 to-violet-500 px-5 py-2 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-slate-500"
          >
            {isSubmitting ? "Consulting Oracle..." : "Reveal Hero Class"}
          </button>
        ) : (
          <button
            type="button"
            onClick={onNext}
            disabled={!selectedOptionId}
            className="rounded-lg border border-violet-400/50 bg-violet-500/20 px-5 py-2 text-sm font-semibold text-violet-100 transition hover:bg-violet-500/30 disabled:cursor-not-allowed disabled:bg-slate-700"
          >
            Next Trial
          </button>
        )}
      </div>
    </section>
  );
}
