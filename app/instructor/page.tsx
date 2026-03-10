import Link from "next/link";
import { RoleGuard } from "@/components/role-guard";

export default function InstructorPage() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-blue-50 px-4 py-10 sm:px-6">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <RoleGuard allowedRoles={["instructor"]}>
        <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Instructor Workspace
          </p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            Class insights and intervention center
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Follow learning signals and design actionable support plans for each cohort.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Switch role
          </Link>
        </header>

        <section className="grid gap-4 md:grid-cols-3">
          <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">Class Trend</h2>
            <p className="mt-2 text-xs text-slate-600">
              Review weekly strengths and growth-edge signals by class.
            </p>
          </article>
          <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">Student Snapshots</h2>
            <p className="mt-2 text-xs text-slate-600">
              Inspect individual learner profiles and progress recommendations.
            </p>
          </article>
          <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">Action Queue</h2>
            <p className="mt-2 text-xs text-slate-600">
              Prioritize students who need timely feedback and confidence support.
            </p>
          </article>
        </section>
        </RoleGuard>
      </div>
    </main>
  );
}
