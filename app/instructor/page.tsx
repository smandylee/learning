import Link from "next/link";
import { RoleGuard } from "@/components/role-guard";
import { InstructorWorkspace } from "@/components/instructor-workspace";
import { SessionToolbar } from "@/components/session-toolbar";

export default function InstructorPage() {
  return (
    <main className="rpg-bg relative min-h-screen overflow-hidden px-4 py-10 sm:px-6">
      <div className="rpg-grid-overlay pointer-events-none absolute inset-0 opacity-40" />
      <div className="relative mx-auto flex w-full max-w-5xl flex-col gap-6">
        <RoleGuard allowedRoles={["instructor"]} redirectOnDenied>
        <SessionToolbar />
        <header className="rpg-panel rounded-2xl p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-200">
            Guild Master Strategy Room
          </p>
          <h1 className="rpg-title-glow mt-2 text-2xl font-bold text-white">
            Build parties, assign quests, and monitor learner growth
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            Use guild data from speaking and TOEIC cohorts to adjust tomorrow's class strategy.
          </p>
          <Link
            href="/login"
            className="mt-4 inline-flex rounded-lg border border-slate-500 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800"
          >
            Switch account
          </Link>
        </header>

        <InstructorWorkspace />
        </RoleGuard>
      </div>
    </main>
  );
}
