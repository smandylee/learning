import { toLearnerClass, type LearnerClass } from "@/lib/lexicon-engine";

export interface StudentProfile {
  userId: string;
  name: string;
  learnerClass: LearnerClass;
  itemLevel: number;
  level: number;
  xp: number;
  sillang: number;
  gold: number;
  avatar: string;
  createdAt: string;
  updatedAt: string;
}

function profileKey(userId: string): string {
  return `lexicon.student.profile.${userId}`;
}

const PROFILE_KEY_PREFIX = "lexicon.student.profile.";

function normalizeLearnerClass(value: string): LearnerClass {
  const mapped =
    value === "구문 마법사"
      ? "Syntax Mage"
      : value === "웅변 기사"
        ? "Verbal Knight"
        : value === "어원 현자"
          ? "Etymology Sage"
          : value === "정밀 추적자"
            ? "Inquisitor"
            : value === "창의적 작가"
              ? "Creative Bard"
              : value === "루틴 술사"
                ? "Chronomancer"
                : value === "끈기 궁수"
                  ? "Ranger"
                  : value === "기초 연금술사"
                    ? "Foundation Alchemist"
                    : value;
  return toLearnerClass(mapped);
}

export function getStudentProfile(userId: string): StudentProfile | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(profileKey(userId));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StudentProfile;
    if (!parsed || parsed.userId !== userId) return null;
    if (typeof parsed.name !== "string" || typeof parsed.learnerClass !== "string") {
      return null;
    }
    if (typeof parsed.itemLevel !== "number") return null;
    const normalizedLevel = Number.isFinite(parsed.level) ? Math.max(1, Math.floor(parsed.level)) : 1;
    const normalizedXp = Number.isFinite(parsed.xp) ? Math.max(0, Math.floor(parsed.xp)) : 0;
    return {
      ...parsed,
      learnerClass: normalizeLearnerClass(parsed.learnerClass),
      level: normalizedLevel,
      xp: normalizedXp,
    };
  } catch {
    return null;
  }
}

export function saveStudentProfile(profile: StudentProfile): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    profileKey(profile.userId),
    JSON.stringify({
      ...profile,
      learnerClass: normalizeLearnerClass(profile.learnerClass),
      level: Number.isFinite(profile.level) ? Math.max(1, Math.floor(profile.level)) : 1,
      xp: Number.isFinite(profile.xp) ? Math.max(0, Math.floor(profile.xp)) : 0,
    }),
  );
}

export function patchStudentProfile(
  userId: string,
  patch: Partial<StudentProfile>,
): StudentProfile | null {
  const current = getStudentProfile(userId);
  if (!current) return null;
  const next: StudentProfile = {
    ...current,
    ...patch,
    userId: current.userId,
    updatedAt: new Date().toISOString(),
  };
  saveStudentProfile(next);
  return next;
}

export function listStudentProfiles(): StudentProfile[] {
  if (typeof window === "undefined") return [];
  const profiles: StudentProfile[] = [];
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const key = window.localStorage.key(i);
    if (!key || !key.startsWith(PROFILE_KEY_PREFIX)) continue;
    const userId = key.slice(PROFILE_KEY_PREFIX.length);
    const profile = getStudentProfile(userId);
    if (profile) profiles.push(profile);
  }
  return profiles;
}
