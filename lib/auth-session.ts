import type { Role } from "@/lib/roles";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

interface DemoAccount extends AuthUser {
  password: string;
}

const AUTH_STORAGE_KEY = "smartlearn.auth.user";

const demoAccounts: DemoAccount[] = [
  {
    id: "acc_student",
    name: "Demo Student",
    email: "student@smartlearn.local",
    password: "student123",
    role: "student",
  },
  {
    id: "acc_instructor",
    name: "Demo Instructor",
    email: "instructor@smartlearn.local",
    password: "instructor123",
    role: "instructor",
  },
  {
    id: "acc_admin",
    name: "Demo Admin",
    email: "admin@smartlearn.local",
    password: "admin123",
    role: "admin",
  },
];

export function getDemoAccounts(): AuthUser[] {
  return demoAccounts.map(({ password: _password, ...account }) => account);
}

export function findDemoAccountByEmail(email: string): AuthUser | null {
  const normalizedEmail = email.trim().toLowerCase();
  const matched = demoAccounts.find(
    (account) => account.email.toLowerCase() === normalizedEmail,
  );
  if (!matched) return null;
  const { id, name, role } = matched;
  return { id, name, role, email: matched.email };
}

export function getDemoLoginHints(): Array<{
  role: Role;
  email: string;
  password: string;
}> {
  return demoAccounts.map((account) => ({
    role: account.role,
    email: account.email,
    password: account.password,
  }));
}

export function authenticate(email: string, password: string): AuthUser | null {
  const normalizedEmail = email.trim().toLowerCase();
  const matched = demoAccounts.find(
    (account) =>
      account.email.toLowerCase() === normalizedEmail &&
      account.password === password,
  );
  if (!matched) return null;
  const { id, name, role } = matched;
  return { id, name, role, email: matched.email };
}

export function setCurrentUser(user: AuthUser): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
}

export function getCurrentUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  const raw = window.sessionStorage.getItem(AUTH_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as AuthUser;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      typeof parsed.id !== "string" ||
      typeof parsed.name !== "string" ||
      typeof parsed.email !== "string" ||
      (parsed.role !== "student" &&
        parsed.role !== "instructor" &&
        parsed.role !== "admin")
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearCurrentUser(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
}
