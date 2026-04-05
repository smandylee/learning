"use client";

import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, ScrollText } from "lucide-react";
import { RoleGuard } from "@/components/role-guard";
import { SessionToolbar } from "@/components/session-toolbar";
import { getCurrentUser } from "@/lib/auth-session";
import { getStudentProfile } from "@/lib/student-profile";
import { readTodayQuestPack, writeTodayQuestPack } from "@/lib/student-quest-storage";
import type { DailyQuest } from "@/lib/lexicon-engine";
import { getWeakAreaRanking, recordQuestSubmission } from "@/lib/learning-analytics";

export default function StudentQuestPage() {
  const params = useParams<{ questId: string }>();
  const router = useRouter();
  const rawQuestId = params?.questId ?? "";
  const questId = useMemo(() => decodeURIComponent(rawQuestId), [rawQuestId]);

  const user = getCurrentUser();
  const profile = user?.role === "student" ? getStudentProfile(user.id) : null;
  const pack = user?.role === "student" ? readTodayQuestPack(user.id) : null;
  const quest = pack?.quests.find((item) => item.id === questId) ?? null;

  const [draftText, setDraftText] = useState("");
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isDone, setIsDone] = useState(Boolean(quest?.reviewStatus === "approved" || quest?.done));
  const weakAreas = user?.role === "student" ? getWeakAreaRanking(user.id).slice(0, 3) : [];

  const countWords = (value: string) =>
    value
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;

  const countEnglishWords = (value: string) =>
    value
      .trim()
      .split(/\s+/)
      .filter((word) => /[a-zA-Z]/.test(word)).length;

  const completeQuest = (submission: DailyQuest["submission"]) => {
    if (!user || !profile || !pack || !quest) return;
    if (quest.reviewStatus === "approved" || quest.done) return;

    const nextPack = {
      ...pack,
      quests: pack.quests.map((item) =>
        item.id === quest.id
          ? {
              ...item,
              done: false,
              submission,
              reviewStatus: "pending" as const,
              reviewNote: "",
              reviewedAt: null,
              reviewedBy: null,
            }
          : item,
      ),
    };
    writeTodayQuestPack(user.id, nextPack);
    recordQuestSubmission(user.id, {
      ...quest,
      submission,
      reviewStatus: "pending",
    });

    setFeedback("Submitted successfully. Your instructor will decide pass or redo.");
  };

  const handleSubmit = () => {
    if (!quest || isDone || quest.reviewStatus === "pending") return;
    const text = draftText.trim();

    if (quest.mission.type === "free-writing") {
      const words = countWords(text);
      const englishWords = countEnglishWords(text);
      if (words < quest.mission.minWords) {
        setFeedback(`At least ${quest.mission.minWords} words are required. Current: ${words} words.`);
        return;
      }
      if (englishWords < Math.max(8, Math.floor(quest.mission.minWords * 0.5))) {
        setFeedback("The English ratio is too low. Please rewrite using English sentences.");
        return;
      }
      completeQuest({
        text,
        selectedOptionIndex: null,
        success: true,
        submittedAt: new Date().toISOString(),
      });
      return;
    }

    if (quest.mission.type === "keyword-check") {
      if (!text) {
        setFeedback("Please write your response first.");
        return;
      }
      if (countEnglishWords(text) < 6) {
        setFeedback("Not enough English expressions. Include more English sentences.");
        return;
      }
      const normalized = text.toLowerCase();
      const missing = quest.mission.requiredKeywords.filter(
        (keyword) => !normalized.includes(keyword.toLowerCase()),
      );
      if (missing.length > 0) {
        setFeedback(`Missing keywords: ${missing.join(", ")}`);
        return;
      }
      completeQuest({
        text,
        selectedOptionIndex: null,
        success: true,
        submittedAt: new Date().toISOString(),
      });
      return;
    }

    if (quest.mission.type === "multiple-choice") {
      if (selectedOption === null) {
        setFeedback("Select an answer before submitting.");
        return;
      }
      if (selectedOption !== quest.mission.quizAnswerIndex) {
        setFeedback("Incorrect answer. Please try again.");
        return;
      }
      completeQuest({
        text: "",
        selectedOptionIndex: selectedOption,
        success: true,
        submittedAt: new Date().toISOString(),
      });
    }
  };

  return (
    <main className="rpg-bg min-h-screen px-4 py-8 sm:px-6">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <RoleGuard allowedRoles={["student"]} redirectOnDenied>
          <SessionToolbar />

          <section className="rpg-panel rounded-2xl p-5">
            <button
              type="button"
              onClick={() => router.push("/student")}
              className="mb-4 inline-flex items-center gap-2 rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-1 text-xs font-semibold text-slate-200"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to main
            </button>

            {!quest ? (
              <div className="rounded-lg border border-rose-400/40 bg-rose-500/10 p-4 text-sm text-rose-100">
                Quest not found. Please select again from today's list.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 p-3">
                  <p className="text-xs text-cyan-200">English Learning Quest</p>
                  <h1 className="mt-1 text-2xl font-black text-white">{quest.title}</h1>
                  <p className="mt-1 text-sm text-slate-200">{quest.description}</p>
                  <p className="mt-2 text-xs text-amber-200">
                    Difficulty {quest.difficulty} · Reward {quest.rewardSillang}S / +{quest.rewardStatPoint}
                  </p>
                  <p className="mt-1 text-xs text-violet-200">
                    Review status:{" "}
                    {quest.reviewStatus === "approved"
                      ? "Approved"
                      : quest.reviewStatus === "pending"
                        ? "Pending review"
                        : quest.reviewStatus === "redo"
                          ? "Redo required"
                          : "Not submitted"}
                  </p>
                  {quest.reviewStatus === "redo" && quest.reviewNote && (
                    <p className="mt-1 text-xs text-rose-200">Redo reason: {quest.reviewNote}</p>
                  )}
                </div>

                <div className="rounded-lg border border-slate-700 bg-slate-900/80 p-3">
                  <p className="inline-flex items-center gap-1 text-sm font-semibold text-cyan-100">
                    <ScrollText className="h-4 w-4" />
                    Mission instructions
                  </p>
                  <p className="mt-1 text-sm text-slate-200">{quest.mission.instruction}</p>

                  {(quest.mission.type === "free-writing" ||
                    quest.mission.type === "keyword-check") && (
                    <textarea
                      value={draftText}
                      onChange={(event) => setDraftText(event.target.value)}
                      placeholder="Write your quest result in English."
                      className="mt-3 h-36 w-full rounded-lg border border-slate-600 bg-slate-950/80 px-3 py-2 text-sm text-slate-100"
                      disabled={isDone || quest.reviewStatus === "pending"}
                    />
                  )}

                  {quest.mission.type === "keyword-check" && (
                    <p className="mt-2 text-xs text-violet-200">
                      Required keywords: {quest.mission.requiredKeywords.join(", ")}
                    </p>
                  )}

                  {quest.mission.type === "multiple-choice" && (
                    <div className="mt-3 space-y-1">
                      <p className="text-sm font-semibold text-slate-100">{quest.mission.quizQuestion}</p>
                      {quest.mission.quizOptions.map((option, idx) => (
                        <label key={option} className="flex items-center gap-2 text-sm text-slate-200">
                          <input
                            type="radio"
                            name="quest-option"
                            checked={selectedOption === idx}
                            onChange={() => setSelectedOption(idx)}
                            disabled={isDone || quest.reviewStatus === "pending"}
                          />
                          {option}
                        </label>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={isDone || quest.reviewStatus === "pending"}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg border border-cyan-300/40 bg-cyan-500/20 px-4 py-2 text-sm font-semibold text-cyan-100 disabled:opacity-40"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {isDone
                      ? "Approved quest"
                      : quest.reviewStatus === "pending"
                        ? "Pending review"
                        : "Submit"}
                  </button>

                  {feedback && <p className="mt-2 text-sm text-emerald-200">{feedback}</p>}
                </div>

                <div className="rounded-lg border border-slate-700 bg-slate-900/80 p-3">
                  <p className="text-sm font-semibold text-cyan-100">Weak Area Tracker</p>
                  {weakAreas.length === 0 ? (
                    <p className="mt-1 text-xs text-slate-300">
                      No weak area signals yet. Keep submitting evidence to build insights.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1 text-xs text-slate-200">
                      {weakAreas.map((area) => (
                        <li key={area.key}>
                          {area.key} · redo {area.redoCount} / submissions {area.submissionCount}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </section>
        </RoleGuard>
      </div>
    </main>
  );
}
