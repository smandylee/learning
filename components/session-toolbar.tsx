"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { clearCurrentUser, getCurrentUser, type AuthUser } from "@/lib/auth-session";

export function SessionToolbar() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    setUser(getCurrentUser());
  }, []);

  const handleSignOut = () => {
    clearCurrentUser();
    router.push("/login");
  };

  return (
    <div className="rpg-panel-soft flex items-center justify-between rounded-xl p-3 backdrop-blur">
      <div>
        <p className="text-xs text-slate-300">Active adventurer profile</p>
        <p className="text-sm font-semibold text-white">
          {user ? `${user.name} (${user.role})` : "Unknown user"}
        </p>
      </div>
      <button
        type="button"
        onClick={handleSignOut}
        className="inline-flex items-center gap-2 rounded-lg border border-slate-500 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800"
      >
        <LogOut className="h-4 w-4" />
        Exit Realm
      </button>
    </div>
  );
}
