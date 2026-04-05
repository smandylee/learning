export interface GuildRoster {
  id: string;
  name: string;
  createdByAdminEmail: string;
  createdAt: string;
  instructorEmails: string[];
  studentEmails: string[];
}

const GUILD_ROSTER_KEY = "lexicon.guild.roster";

export function readGuildRosters(): GuildRoster[] {
  if (typeof window === "undefined") return [];
  const raw = window.localStorage.getItem(GUILD_ROSTER_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is GuildRoster =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as GuildRoster).id === "string" &&
        typeof (item as GuildRoster).name === "string" &&
        Array.isArray((item as GuildRoster).instructorEmails) &&
        Array.isArray((item as GuildRoster).studentEmails),
    );
  } catch {
    return [];
  }
}

export function writeGuildRosters(guilds: GuildRoster[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(GUILD_ROSTER_KEY, JSON.stringify(guilds));
}

export function createGuildRoster(name: string, adminEmail: string): GuildRoster {
  const guild: GuildRoster = {
    id: `guild-${Date.now()}`,
    name: name.trim(),
    createdByAdminEmail: adminEmail,
    createdAt: new Date().toISOString(),
    instructorEmails: [],
    studentEmails: [],
  };
  const current = readGuildRosters();
  writeGuildRosters([guild, ...current]);
  return guild;
}

export function inviteInstructorToGuild(guildId: string, instructorEmail: string): GuildRoster | null {
  const email = instructorEmail.trim().toLowerCase();
  const current = readGuildRosters();
  let updated: GuildRoster | null = null;
  const next = current.map((guild) => {
    if (guild.id !== guildId) return guild;
    if (guild.instructorEmails.includes(email)) {
      updated = guild;
      return guild;
    }
    updated = {
      ...guild,
      instructorEmails: [...guild.instructorEmails, email],
    };
    return updated;
  });
  writeGuildRosters(next);
  return updated;
}

export function inviteStudentToGuild(guildId: string, studentEmail: string): GuildRoster | null {
  const email = studentEmail.trim().toLowerCase();
  const current = readGuildRosters();
  let updated: GuildRoster | null = null;
  const next = current.map((guild) => {
    if (guild.id !== guildId) return guild;
    if (guild.studentEmails.includes(email)) {
      updated = guild;
      return guild;
    }
    updated = {
      ...guild,
      studentEmails: [...guild.studentEmails, email],
    };
    return updated;
  });
  writeGuildRosters(next);
  return updated;
}

export function listGuildsForInstructor(email: string): GuildRoster[] {
  const normalized = email.trim().toLowerCase();
  return readGuildRosters().filter((guild) => guild.instructorEmails.includes(normalized));
}
