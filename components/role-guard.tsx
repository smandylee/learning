"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { getRole } from "@/lib/role-session";
import type { Role } from "@/lib/roles";

interface RoleGuardProps {
  allowedRoles: Role[];
  children: ReactNode;
  redirectOnDenied?: boolean;
  redirectTo?: string;
}

export function RoleGuard({
  allowedRoles,
  children,
  redirectOnDenied = false,
  redirectTo = "/login",
}: RoleGuardProps) {
  const router = useRouter();
  const [resolvedRole, setResolvedRole] = useState<Role | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    setResolvedRole(getRole());
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (!redirectOnDenied) return;
    if (!isHydrated) return;
    if (resolvedRole && allowedRoles.includes(resolvedRole)) return;
    router.replace(redirectTo);
  }, [allowedRoles, isHydrated, redirectOnDenied, redirectTo, resolvedRole, router]);

  const hasAccess = useMemo(() => {
    if (!isHydrated) return false;
    if (!resolvedRole) return false;
    return allowedRoles.includes(resolvedRole);
  }, [allowedRoles, isHydrated, resolvedRole]);

  const handleGoHome = () => {
    router.push("/");
  };

  if (!isHydrated) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm text-slate-600">Checking your role...</p>
      </section>
    );
  }

  if (!hasAccess) {
    if (redirectOnDenied) {
      return (
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm text-slate-600">Redirecting to role selector...</p>
        </section>
      );
    }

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
