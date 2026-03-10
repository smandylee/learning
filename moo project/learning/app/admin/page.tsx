import Link from "next/link";
import { RoleGuard } from "@/components/role-guard";

export default function AdminPage() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-blue-50 px-4 py-10 sm:px-6">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <RoleGuard allowedRoles={["admin"]}>
        <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
            Administrator Workspace
          </p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            Platform governance dashboard
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Manage platform settings, user lifecycle, and rollout quality from one place.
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
            <h2 className="text-sm font-semibold text-slate-900">User Controls</h2>
            <p className="mt-2 text-xs text-slate-600">
              Add, suspend, and review organization-level user access.
            </p>
          </article>
          <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">Class Governance</h2>
            <p className="mt-2 text-xs text-slate-600">
              Monitor class creation standards and teaching assignment coverage.
            </p>
          </article>
          <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">Reliability Watch</h2>
            <p className="mt-2 text-xs text-slate-600">
              Track AI availability, fallback rates, and reporting quality checks.
            </p>
          </article>
        </section>
        </RoleGuard>
      </div>
    </main>
  );
}
