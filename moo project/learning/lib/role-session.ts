import { isRole, type Role } from "@/lib/roles";

const ROLE_STORAGE_KEY = "smartlearn.role";

export function getRole(): Role | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(ROLE_STORAGE_KEY);
  if (!raw) return null;
  return isRole(raw) ? raw : null;
}

export function setRole(role: Role): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ROLE_STORAGE_KEY, role);
}

export function clearRole(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ROLE_STORAGE_KEY);
}

export function getRoleStorageKey(): string {
  return ROLE_STORAGE_KEY;
}
