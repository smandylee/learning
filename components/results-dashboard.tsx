"use client";

import {
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";
import { Compass, Sparkles, Target } from "lucide-react";
import type { AnalysisResult } from "@/lib/analysis-engine";

interface ResultsDashboardProps {
  analysis: AnalysisResult;
  source: "vertex" | "local-fallback";
  payloadJson: string;
}

export function ResultsDashboard({
  analysis,
  source,
  payloadJson,
}: ResultsDashboardProps) {
  return (
    <section className="w-full space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Analysis source: {source === "vertex" ? "Vertex AI" : "Local fallback analysis"}
        </p>
        <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          Core Soul: {analysis.coreSoul}
        </h2>
        <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
          {analysis.resonanceMessage}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <article className="rounded-xl border border-slate-200 p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Target className="h-4 w-4 text-blue-600" />
            Strength and growth balance
          </h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={analysis.radarData}>
                <PolarGrid />
                <PolarAngleAxis dataKey="subject" />
                <Radar
                  dataKey="score"
                  stroke="#2563eb"
                  fill="#3b82f6"
                  fillOpacity={0.35}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="space-y-4 rounded-xl border border-slate-200 p-4">
          <div>
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
              <Sparkles className="h-4 w-4 text-amber-500" />
              Practical insights
            </h3>
            <ul className="space-y-2 text-sm text-slate-600">
              {analysis.practicalInsights.map((item) => (
                <li key={item}>- {item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
              <Compass className="h-4 w-4 text-emerald-600" />
              Growth edges
            </h3>
            <ul className="space-y-2 text-sm text-slate-600">
              {analysis.growthEdges.map((item) => (
                <li key={item}>- {item}</li>
              ))}
            </ul>
          </div>
        </article>
      </div>

      <article className="space-y-3 rounded-xl border border-slate-200 p-4">
        <h3 className="text-sm font-semibold text-slate-700">
          Personalized 3-step learning roadmap
        </h3>
        <div className="grid gap-3 md:grid-cols-3">
          {analysis.roadmap.map((step) => (
            <div key={step.stage} className="rounded-lg bg-slate-50 p-3">
              <p className="text-sm font-bold text-slate-800">{step.stage}</p>
              <p className="mt-1 text-xs text-slate-600">{step.goal}</p>
              <ul className="mt-2 space-y-1 text-xs text-slate-600">
                {step.actionItems.map((action) => (
                  <li key={action}>- {action}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </article>

      <article className="space-y-2 rounded-xl border border-slate-200 p-4">
        <h3 className="text-sm font-semibold text-slate-700">JSON payload for AI engine</h3>
        <textarea
          readOnly
          value={payloadJson}
          className="h-40 w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-700"
        />
      </article>
    </section>
  );
}
