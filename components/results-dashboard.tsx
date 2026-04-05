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
import { KingdomQuestBoard } from "@/components/kingdom-quest-board";

interface ResultsDashboardProps {
  analysis: AnalysisResult;
  source: "vertex" | "local-fallback";
  payloadJson: string;
  selectedClass?: string | null;
}

export function ResultsDashboard({
  analysis,
  source,
  payloadJson,
  selectedClass,
}: ResultsDashboardProps) {
  const activeClass = selectedClass ?? analysis.coreSoul;
  const handleExportCsv = () => {
    const rows: string[] = [];
    rows.push(`"field","value"`);
    rows.push(`"source","${source}"`);
    rows.push(`"coreSoul","${analysis.coreSoul.replaceAll("\"", "\"\"")}"`);
    rows.push(
      `"resonanceMessage","${analysis.resonanceMessage.replaceAll("\"", "\"\"")}"`,
    );
    rows.push(`"strengths","${analysis.strengths.join(" | ").replaceAll("\"", "\"\"")}"`);
    rows.push(
      `"growthEdges","${analysis.growthEdges.join(" | ").replaceAll("\"", "\"\"")}"`,
    );
    rows.push(
      `"practicalInsights","${analysis.practicalInsights.join(" | ").replaceAll("\"", "\"\"")}"`,
    );
    rows.push("");
    rows.push(`"radar_subject","radar_score","radar_fullMark"`);
    analysis.radarData.forEach((point) => {
      rows.push(`"${point.subject}","${point.score}","${point.fullMark}"`);
    });

    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "student-analysis-report.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    const html = `
      <html>
        <head>
          <title>Student Analysis Report</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; }
            h1, h2 { margin: 0 0 8px; }
            p, li { font-size: 13px; line-height: 1.5; }
            ul { margin: 0; padding-left: 20px; }
            .section { margin-top: 18px; }
          </style>
        </head>
        <body>
          <h1>Student Analysis Report</h1>
          <p>Source: ${source === "vertex" ? "Vertex AI" : "Local fallback analysis"}</p>
          <div class="section">
            <h2>Core Soul</h2>
            <p><strong>${analysis.coreSoul}</strong></p>
            <p>${analysis.resonanceMessage}</p>
          </div>
          <div class="section">
            <h2>Practical Insights</h2>
            <ul>${analysis.practicalInsights.map((item) => `<li>${item}</li>`).join("")}</ul>
          </div>
          <div class="section">
            <h2>Growth Edges</h2>
            <ul>${analysis.growthEdges.map((item) => `<li>${item}</li>`).join("")}</ul>
          </div>
          <div class="section">
            <h2>Roadmap</h2>
            ${analysis.roadmap
              .map(
                (step) =>
                  `<p><strong>${step.stage}</strong> - ${step.goal}</p><ul>${step.actionItems
                    .map((action) => `<li>${action}</li>`)
                    .join("")}</ul>`,
              )
              .join("")}
          </div>
        </body>
      </html>
    `;

    const win = window.open("", "_blank", "noopener,noreferrer,width=960,height=720");
    if (!win) return;
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <section className="rpg-panel w-full space-y-6 rounded-2xl p-5 backdrop-blur sm:p-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
          Oracle source: {source === "vertex" ? "The Oracle (Vertex)" : "Camp fallback engine"}
        </p>
        <h2 className="rpg-title-glow text-2xl font-bold text-white sm:text-3xl">
          Hero Class: {activeClass}
        </h2>
        <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
          {analysis.resonanceMessage}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="rounded-lg border border-slate-500 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="rounded-lg bg-gradient-to-r from-cyan-500 to-violet-500 px-3 py-2 text-xs font-semibold text-white hover:brightness-110"
          >
            Export PDF
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <article className="rpg-panel-soft rounded-xl p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-200">
            <Target className="h-4 w-4 text-cyan-300" />
            Ability Hexagon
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

        <article className="rpg-panel-soft space-y-4 rounded-xl p-4">
          <div>
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-200">
              <Sparkles className="h-4 w-4 text-amber-300" />
              Quest rewards for your class
            </h3>
            <ul className="space-y-2 text-sm text-slate-300">
              {analysis.practicalInsights.map((item) => (
                <li key={item}>- {item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-200">
              <Compass className="h-4 w-4 text-emerald-300" />
              Weakness alerts
            </h3>
            <ul className="space-y-2 text-sm text-slate-300">
              {analysis.growthEdges.map((item) => (
                <li key={item}>- {item}</li>
              ))}
            </ul>
          </div>
        </article>
      </div>

      <article className="rpg-panel-soft space-y-3 rounded-xl p-4">
        <h3 className="text-sm font-semibold text-slate-200">
          World Map: 3-zone quest route
        </h3>
        <div className="grid gap-3 md:grid-cols-3">
          {analysis.roadmap.map((step) => (
            <div key={step.stage} className="rounded-lg border border-slate-700 bg-slate-900/85 p-3">
              <p className="text-sm font-bold text-cyan-100">{step.stage}</p>
              <p className="mt-1 text-xs text-slate-300">{step.goal}</p>
              <ul className="mt-2 space-y-1 text-xs text-slate-300">
                {step.actionItems.map((action) => (
                  <li key={action}>- {action}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </article>

      <KingdomQuestBoard analysis={analysis} selectedClass={activeClass} />

      <article className="rpg-panel-soft space-y-2 rounded-xl p-4">
        <h3 className="text-sm font-semibold text-slate-200">Oracle input log (JSON)</h3>
        <textarea
          readOnly
          value={payloadJson}
          className="h-40 w-full rounded-lg border border-slate-700 bg-slate-900 p-3 font-mono text-xs text-slate-200"
        />
      </article>
    </section>
  );
}
