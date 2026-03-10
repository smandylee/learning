import Link from "next/link";
import { RoleGuard } from "@/components/role-guard";
import { StudentAssessment } from "@/components/student-assessment";

export default function StudentPage() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-blue-50 px-4 py-10 sm:px-6">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
        <RoleGuard allowedRoles={["student"]}>
          <div className="flex justify-end">
            <Link
              href="/"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Switch role
            </Link>
          </div>
          <StudentAssessment />
        </RoleGuard>
      </div>
    </main>
  );
}
