export interface GuildMission {
  id: string;
  title: string;
  objective: string;
  rewardGold: number;
  roleHints: string[];
  assignedUserIds: string[];
  claimedUserIds: string[];
  roleAssignments: Record<string, string>;
  contributionScores: Record<string, number>;
  contributionLogs: Array<{
    userId: string;
    scoreDelta: number;
    note: string;
    submittedAt: string;
  }>;
  createdAt: string;
  createdBy: string;
  status: "active" | "closed";
}

const GUILD_MISSION_KEY = "lexicon.guild.missions";

export function readGuildMissions(): GuildMission[] {
  if (typeof window === "undefined") return [];
  const raw = window.localStorage.getItem(GUILD_MISSION_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is GuildMission =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as GuildMission).id === "string" &&
          Array.isArray((item as GuildMission).assignedUserIds),
      )
      .map((mission) => ({
        ...mission,
        claimedUserIds: Array.isArray(mission.claimedUserIds) ? mission.claimedUserIds : [],
        roleAssignments:
          mission.roleAssignments && typeof mission.roleAssignments === "object"
            ? mission.roleAssignments
            : {},
        contributionScores:
          mission.contributionScores && typeof mission.contributionScores === "object"
            ? mission.contributionScores
            : {},
        contributionLogs: Array.isArray(mission.contributionLogs) ? mission.contributionLogs : [],
      }));
  } catch {
    return [];
  }
}

export function writeGuildMissions(missions: GuildMission[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(GUILD_MISSION_KEY, JSON.stringify(missions));
}

export function publishGuildMission(
  mission: Omit<GuildMission, "id" | "createdAt" | "status" | "claimedUserIds">,
): GuildMission {
  const nextMission: GuildMission = {
    id: `guild-mission-${Date.now()}`,
    createdAt: new Date().toISOString(),
    status: "active",
    claimedUserIds: [],
    ...mission,
  };
  const missions = readGuildMissions();
  writeGuildMissions([nextMission, ...missions]);
  return nextMission;
}

export function getActiveGuildMissionForUser(userId: string): GuildMission | null {
  const missions = readGuildMissions();
  return (
    missions.find(
      (mission) =>
        mission.status === "active" &&
        mission.assignedUserIds.includes(userId),
    ) ?? null
  );
}

export function claimGuildMissionReward(
  missionId: string,
  userId: string,
): GuildMission | null {
  const missions = readGuildMissions();
  let updated: GuildMission | null = null;
  const next = missions.map((mission) => {
    if (mission.id !== missionId) return mission;
    if (!mission.assignedUserIds.includes(userId)) return mission;
    if (mission.claimedUserIds.includes(userId)) {
      updated = mission;
      return mission;
    }
    updated = {
      ...mission,
      claimedUserIds: [...mission.claimedUserIds, userId],
    };
    return updated;
  });
  writeGuildMissions(next);
  return updated;
}

export function submitGuildContribution(
  missionId: string,
  userId: string,
  scoreDelta: number,
  note: string,
): GuildMission | null {
  const missions = readGuildMissions();
  let updated: GuildMission | null = null;
  const normalizedDelta = Math.max(1, Math.min(40, Math.round(scoreDelta)));

  const next = missions.map((mission) => {
    if (mission.id !== missionId) return mission;
    if (!mission.assignedUserIds.includes(userId)) return mission;
    const current = mission.contributionScores[userId] ?? 0;
    const nextScore = Math.max(0, Math.min(100, current + normalizedDelta));
    updated = {
      ...mission,
      contributionScores: {
        ...mission.contributionScores,
        [userId]: nextScore,
      },
      contributionLogs: [
        ...mission.contributionLogs,
        {
          userId,
          scoreDelta: normalizedDelta,
          note: note.trim(),
          submittedAt: new Date().toISOString(),
        },
      ],
    };
    return updated;
  });

  writeGuildMissions(next);
  return updated;
}
