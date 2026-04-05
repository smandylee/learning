"use client";

import { useState } from "react";
import { clearTodayQuestPack } from "@/lib/student-quest-storage";
import { clearLearningAnalytics } from "@/lib/learning-analytics";
import { readMaskNameSetting, writeMaskNameSetting } from "@/lib/privacy-settings";

interface AiTrustPanelProps {
  userId: string;
  questSource: "vertex" | "local-fallback";
  fallbackReason: string | null;
  onResetRequested: () => void;
}

export function AiTrustPanel({
  userId,
  questSource,
  fallbackReason,
  onResetRequested,
}: AiTrustPanelProps) {
  const [maskName, setMaskName] = useState(() => readMaskNameSetting(userId));
  const [status, setStatus] = useState<string | null>(null);

  const toggleMask = () => {
    const next = !maskName;
    setMaskName(next);
    writeMaskNameSetting(userId, next);
    setStatus(next ? "Name masking enabled for analytics view." : "Name masking disabled.");
  };

  const clearAiLogs = () => {
    clearTodayQuestPack(userId);
    clearLearningAnalytics(userId);
    setStatus("Today's quest cache and analytics logs were deleted.");
    onResetRequested();
  };

  return (
    <section className="rpg-panel-soft rounded-2xl p-4">
      <h3 className="text-sm font-semibold text-cyan-100">AI Trust & Transparency</h3>
      <ul className="mt-2 space-y-1 text-xs text-slate-200">
        <li>- Current quest source: {questSource === "vertex" ? "Oracle (Vertex AI)" : "Local fallback"}</li>
        <li>- Inputs used: learner class, item level, date seed, and review history state.</li>
        <li>- Instructor can override every quest with approve/redo decisions.</li>
        {fallbackReason ? <li>- Fallback reason: {fallbackReason}</li> : null}
      </ul>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={toggleMask}
          className="rounded border border-slate-600 px-3 py-1 text-xs text-slate-100"
        >
          {maskName ? "Disable name masking" : "Enable name masking"}
        </button>
        <button
          type="button"
          onClick={clearAiLogs}
          className="rounded border border-rose-500/60 px-3 py-1 text-xs text-rose-100"
        >
          Delete AI logs
        </button>
      </div>
      {status ? <p className="mt-2 text-xs text-emerald-200">{status}</p> : null}
    </section>
  );
}
