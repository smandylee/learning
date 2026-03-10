"use client";

import { useMemo, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { getRole } from "@/lib/role-session";
import type { Role } from "@/lib/roles";

interface RoleGuardProps {
  allowedRoles: Role[];
  children: ReactNode;
}

export function RoleGuard({ allowedRoles, children }: RoleGuardProps) {
  const router = useRouter();
  const resolvedRole = getRole();

  const hasAccess = useMemo(() => {
    if (!resolvedRole) return false;
    return allowedRoles.includes(resolvedRole);
  }, [allowedRoles, resolvedRole]);

  const handleGoHome = () => {
    router.push("/");
  };

  if (!hasAccess) {
    return (
      <section className="rounded-xl border border-rose-200 bg-rose-50 p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-rose-800">Access restricted</h2>
        <p className="mt-2 text-sm text-rose-700">
          This page is available only to the assigned role. Please choose the correct role
          first.
        </p>
        <button
          type="button"
          onClick={handleGoHome}
          className="mt-4 rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800"
        >
          Go to role selector
        </button>
      </section>
    );
  }

  return <>{children}</>;
}
