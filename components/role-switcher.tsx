"use client";

import { useRouter } from "next/navigation";
import type { ComponentType } from "react";
import { ShieldCheck, GraduationCap, UserRound } from "lucide-react";
import { roleMetas, type Role } from "@/lib/roles";
import { setRole } from "@/lib/role-session";

const iconMap = {
  admin: ShieldCheck,
  instructor: GraduationCap,
  student: UserRound,
} satisfies Record<Role, ComponentType<{ className?: string }>>;

export function RoleSwitcher() {
  const router = useRouter();

  const handlePickRole = (role: Role, route: string) => {
    setRole(role);
    router.push(route);
  };

  return (
    <section className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
          SmartLearn AI
        </p>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          Choose your role to continue
        </h1>
        <p className="text-sm text-slate-600 sm:text-base">
          This prototype uses a mock role session to validate role-based workflows.
        </p>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {roleMetas.map((meta) => {
          const Icon = iconMap[meta.id];
          return (
            <button
              key={meta.id}
              type="button"
              onClick={() => handlePickRole(meta.id, meta.defaultRoute)}
              className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:border-blue-300 hover:bg-blue-50"
            >
              <Icon className="mb-3 h-5 w-5 text-blue-700" />
              <p className="text-sm font-semibold text-slate-900">{meta.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{meta.description}</p>
            </button>
          );
        })}
      </div>
    </section>
  );
}
