"use client";

import { useEffect, useState } from "react";
import { Bell, Compass, ScrollText, Swords } from "lucide-react";
import { RoleGuard } from "@/components/role-guard";
import { SessionToolbar } from "@/components/session-toolbar";
import { StudentAssessment } from "@/components/student-assessment";
import { StudentTools } from "@/components/student-tools";
import { computeItemLevel, learnerClassCatalog } from "@/lib/lexicon-engine";
import { getCurrentUser } from "@/lib/auth-session";
import {
  getStudentProfile,
  patchStudentProfile,
  saveStudentProfile,
  type StudentProfile,
} from "@/lib/student-profile";
import type { AnalysisResult } from "@/lib/analysis-engine";
import { StudentMainDashboard } from "@/components/student-main-dashboard";
import {
  markAllQuestRemindersRead,
  readQuestReminders,
  type QuestReminder,
} from "@/lib/quest-reminder-storage";

type StudentMenu = "hub" | "trial" | "log";
const JOB_SELECTION_KEY = "lexicon.selectedClass";

export default function StudentPage() {
  const [menu, setMenu] = useState<StudentMenu>("hub");
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [reminders, setReminders] = useState<QuestReminder[]>([]);
  const [isReminderOpen, setIsReminderOpen] = useState(false);

  useEffect(() => {
    const user = getCurrentUser();
    if (!user || user.role !== "student") {
      setIsLoadingProfile(false);
      return;
    }
    setProfile(getStudentProfile(user.id));
    setReminders(readQuestReminders(user.id));
    setIsLoadingProfile(false);
  }, []);

  useEffect(() => {
    if (!profile) return;
    const timer = window.setInterval(() => {
      setReminders(readQuestReminders(profile.userId));
    }, 4000);
    return () => window.clearInterval(timer);
  }, [profile]);

  useEffect(() => {
    if (!profile) return;
    if (profile.gold <= 0) return;
    const merged = patchStudentProfile(profile.userId, {
      sillang: profile.sillang + profile.gold,
      gold: 0,
    });
    if (merged) setProfile(merged);
  }, [profile]);

  const handleOnboardingComplete = (result: AnalysisResult) => {
    const user = getCurrentUser();
    if (!user || user.role !== "student") return;
    const matched = learnerClassCatalog.find((job) => job.id === result.coreSoul);
    const learnerClass = matched?.id ?? "Foundation Alchemist";
    const itemLevel = computeItemLevel(result.radarData);
    const nextProfile: StudentProfile = {
      userId: user.id,
      name: user.name,
      learnerClass,
      itemLevel,
      level: 1,
      xp: 0,
      sillang: 0,
      gold: 0,
      avatar: "default",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    saveStudentProfile(nextProfile);
    setProfile(nextProfile);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(JOB_SELECTION_KEY, learnerClass);
    }
  };

  const handleReassessmentComplete = (result: AnalysisResult) => {
    if (!profile) return;
    const matched = learnerClassCatalog.find((job) => job.id === result.coreSoul);
    const learnerClass = matched?.id ?? profile.learnerClass;
    const nextProfile: StudentProfile = {
      ...profile,
      learnerClass,
      itemLevel: computeItemLevel(result.radarData),
      updatedAt: new Date().toISOString(),
    };
    saveStudentProfile(nextProfile);
    setProfile(nextProfile);
  };

  return (
    <main className="rpg-bg relative min-h-screen overflow-hidden px-4 py-10 sm:px-6">
      <div className="rpg-grid-overlay pointer-events-none absolute inset-0 opacity-40" />
      <div className="pointer-events-none absolute -left-24 -top-24 h-56 w-56 rounded-full bg-cyan-400/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-16 top-20 h-56 w-56 rounded-full bg-violet-500/20 blur-3xl" />

      <div className="relative mx-auto flex w-full max-w-5xl flex-col gap-4">
        <section className="rpg-panel rounded-2xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-cyan-200">
                The Scholar&apos;s Quest
              </p>
              <h1 className="rpg-title-glow text-xl font-bold text-white sm:text-2xl">
                Adventurer Command HUD
              </h1>
            </div>
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsReminderOpen((prev) => !prev)}
                className="relative rounded-full border border-cyan-300/50 bg-slate-900/75 p-2 text-cyan-100"
                aria-label="Open notifications"
              >
                <Bell className="h-4 w-4" />
                {reminders.filter((item) => item.readAt === null).length > 0 ? (
                  <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {reminders.filter((item) => item.readAt === null).length}
                  </span>
                ) : null}
              </button>
              {isReminderOpen && (
                <div className="absolute right-0 z-20 mt-2 w-72 rounded-xl border border-slate-700 bg-slate-950/95 p-3 shadow-xl">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wider text-cyan-200">Notifications</p>
                    {profile ? (
                      <button
                        type="button"
                        onClick={() => setReminders(markAllQuestRemindersRead(profile.userId))}
                        className="rounded border border-slate-600 px-2 py-0.5 text-[10px] text-slate-200"
                      >
                        Mark all read
                      </button>
                    ) : null}
                  </div>
                  {reminders.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-300">No notifications.</p>
                  ) : (
                    <ul className="mt-2 max-h-56 space-y-1 overflow-y-auto text-xs text-slate-200">
                      {reminders.slice(0, 8).map((item) => (
                        <li
                          key={item.id}
                          className={`rounded px-2 py-1 ${
                            item.readAt ? "bg-slate-800/70 text-slate-300" : "bg-cyan-500/15 text-cyan-100"
                          }`}
                        >
                          {item.message}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
        <RoleGuard allowedRoles={["student"]} redirectOnDenied>
          <SessionToolbar />

          <section className="rpg-panel-soft rounded-2xl p-4">
            <p className="text-xs uppercase tracking-widest text-slate-300">Adventurer Menu</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => setMenu("hub")}
                className={`rounded-lg border px-3 py-2 text-sm font-semibold ${
                  menu === "hub"
                    ? "border-cyan-400/60 bg-cyan-500/15 text-cyan-100"
                    : "border-slate-600 bg-slate-900/70 text-slate-200 hover:bg-slate-800"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Compass className="h-4 w-4" />
                  Main Hub
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMenu("trial")}
                className={`rounded-lg border px-3 py-2 text-sm font-semibold ${
                  menu === "trial"
                    ? "border-cyan-400/60 bg-cyan-500/15 text-cyan-100"
                    : "border-slate-600 bg-slate-900/70 text-slate-200 hover:bg-slate-800"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Swords className="h-4 w-4" />
                  Re-assessment
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMenu("log")}
                className={`rounded-lg border px-3 py-2 text-sm font-semibold ${
                  menu === "log"
                    ? "border-cyan-400/60 bg-cyan-500/15 text-cyan-100"
                    : "border-slate-600 bg-slate-900/70 text-slate-200 hover:bg-slate-800"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <ScrollText className="h-4 w-4" />
                  Study Log
                </span>
              </button>
            </div>
          </section>

          {isLoadingProfile && (
            <section className="rpg-panel-soft rounded-2xl p-5">
              <p className="text-sm text-slate-300">Loading student profile...</p>
            </section>
          )}

          {!isLoadingProfile && !profile && (
            <section className="space-y-4">
              <article className="rpg-panel-soft rounded-2xl p-5">
                <h2 className="text-xl font-bold text-white">First Login Detected</h2>
                <p className="mt-2 text-sm text-slate-300">
                  First-time adventurers must complete the Pathfinder Trial to lock their class.
                </p>
              </article>
              <StudentAssessment onAssessmentComplete={handleOnboardingComplete} />
            </section>
          )}

          {!isLoadingProfile && profile && menu === "hub" && (
            <StudentMainDashboard profile={profile} onProfileUpdated={setProfile} />
          )}

          {!isLoadingProfile && profile && menu === "trial" && (
            <StudentAssessment
              selectedClass={profile.learnerClass}
              onAssessmentComplete={handleReassessmentComplete}
            />
          )}
          {!isLoadingProfile && profile && menu === "log" && <StudentTools />}
        </RoleGuard>
      </div>
    </main>
  );
}
