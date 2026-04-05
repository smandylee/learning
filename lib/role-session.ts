import { clearCurrentUser, getCurrentUser, setCurrentUser } from "@/lib/auth-session";
import type { Role } from "@/lib/roles";

const ROLE_STORAGE_KEY = "smartlearn.role";

export function getRole(): Role | null {
  const user = getCurrentUser();
  if (user) return user.role;

  if (typeof window === "undefined") return null;
  const legacyRole = window.sessionStorage.getItem(ROLE_STORAGE_KEY);
  if (
    legacyRole === "student" ||
    legacyRole === "instructor" ||
    legacyRole === "admin"
  ) {
    return legacyRole;
  }
  return null;
}

export function setRole(role: Role): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(ROLE_STORAGE_KEY, role);
  setCurrentUser({
    id: `legacy_${role}`,
    name: `Legacy ${role}`,
    email: `${role}@legacy.local`,
    role,
  });
}

export function clearRole(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(ROLE_STORAGE_KEY);
  clearCurrentUser();
}

export function getRoleStorageKey(): string {
  return ROLE_STORAGE_KEY;
}
