"use client";

import { useEffect, useMemo, useState } from "react";
import { Shield, UserCog, UserPlus } from "lucide-react";
import type { Role } from "@/lib/roles";
import { getCurrentUser } from "@/lib/auth-session";
import {
  createGuildRoster,
  inviteInstructorToGuild,
  readGuildRosters,
  type GuildRoster,
} from "@/lib/guild-roster";

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
}

interface AdminSettings {
  fallbackEnabled: boolean;
  registrationOpen: boolean;
}

interface AuditLog {
  id: string;
  message: string;
  createdAt: string;
}

const USERS_STORAGE_KEY = "smartlearn.admin.users";
const SETTINGS_STORAGE_KEY = "smartlearn.admin.settings";
const AUDIT_STORAGE_KEY = "smartlearn.admin.audit";

const defaultUsers: AdminUser[] = [
  {
    id: "u_admin",
    name: "Platform Admin",
    email: "admin@smartlearn.local",
    role: "admin",
    active: true,
  },
  {
    id: "u_inst",
    name: "Class Instructor",
    email: "instructor@smartlearn.local",
    role: "instructor",
    active: true,
  },
  {
    id: "u_st",
    name: "Demo Student",
    email: "student@smartlearn.local",
    role: "student",
    active: true,
  },
];

const defaultSettings: AdminSettings = {
  fallbackEnabled: true,
  registrationOpen: false,
};

function parseOrDefault<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function AdminWorkspace() {
  const [users, setUsers] = useState<AdminUser[]>(defaultUsers);
  const [settings, setSettings] = useState<AdminSettings>(defaultSettings);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("student");
  const [guilds, setGuilds] = useState<GuildRoster[]>([]);
  const [guildName, setGuildName] = useState("");
  const [selectedGuildId, setSelectedGuildId] = useState("");
  const [instructorInviteEmail, setInstructorInviteEmail] = useState("");
  const [guildStatus, setGuildStatus] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setUsers(parseOrDefault<AdminUser[]>(
      window.localStorage.getItem(USERS_STORAGE_KEY),
      defaultUsers,
    ));
    setSettings(parseOrDefault<AdminSettings>(
      window.localStorage.getItem(SETTINGS_STORAGE_KEY),
      defaultSettings,
    ));
    setAuditLogs(parseOrDefault<AuditLog[]>(
      window.localStorage.getItem(AUDIT_STORAGE_KEY),
      [],
    ));
    setGuilds(readGuildRosters());
  }, []);

  const writeUsers = (next: AdminUser[]) => {
    setUsers(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(next));
    }
  };

  const writeSettings = (next: AdminSettings) => {
    setSettings(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    }
  };

  const appendAudit = (message: string) => {
    const item: AuditLog = {
      id: `audit_${Date.now()}`,
      message,
      createdAt: new Date().toLocaleString(),
    };
    const next = [item, ...auditLogs].slice(0, 20);
    setAuditLogs(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(next));
    }
  };

  const stats = useMemo(() => {
    const activeUsers = users.filter((user) => user.active).length;
    const suspendedUsers = users.length - activeUsers;
    return { totalUsers: users.length, activeUsers, suspendedUsers };
  }, [users]);

  const handleAddUser = () => {
    if (!name.trim() || !email.trim()) return;
    const nextUser: AdminUser = {
      id: `u_${Date.now()}`,
      name: name.trim(),
      email: email.trim(),
      role,
      active: true,
    };
    writeUsers([nextUser, ...users]);
    appendAudit(`Created user ${nextUser.email} as ${nextUser.role}.`);
    setName("");
    setEmail("");
    setRole("student");
  };

  const handleToggleUser = (id: string) => {
    const next = users.map((user) =>
      user.id === id ? { ...user, active: !user.active } : user,
    );
    const changed = next.find((user) => user.id === id);
    writeUsers(next);
    if (changed) {
      appendAudit(
        `${changed.email} was ${changed.active ? "activated" : "suspended"}.`,
      );
    }
  };

  const handleSettingToggle = (key: keyof AdminSettings) => {
    const next = { ...settings, [key]: !settings[key] };
    writeSettings(next);
    appendAudit(`Setting ${key} changed to ${next[key] ? "ON" : "OFF"}.`);
  };

  const refreshGuilds = () => {
    setGuilds(readGuildRosters());
  };

  const handleCreateGuild = () => {
    if (!guildName.trim()) return;
    const me = getCurrentUser();
    const adminEmail = me?.email ?? "admin@smartlearn.local";
    const created = createGuildRoster(guildName, adminEmail);
    setGuildStatus(`Guild created: ${created.name}`);
    setGuildName("");
    setSelectedGuildId(created.id);
    refreshGuilds();
    appendAudit(`Admin created guild ${created.name}.`);
  };

  const handleInviteInstructor = () => {
    if (!selectedGuildId || !instructorInviteEmail.trim()) return;
    const updated = inviteInstructorToGuild(selectedGuildId, instructorInviteEmail);
    if (!updated) {
      setGuildStatus("Guild not found for instructor invite.");
      return;
    }
    setGuildStatus(`Instructor invited: ${instructorInviteEmail.toLowerCase()} -> ${updated.name}`);
    setInstructorInviteEmail("");
    refreshGuilds();
    appendAudit(`Instructor ${instructorInviteEmail.toLowerCase()} invited to guild ${updated.name}.`);
  };

  return (
    <div className="space-y-6">
      <section className="grid gap-4 md:grid-cols-3">
        <article className="rpg-panel-soft rounded-xl p-4">
          <p className="text-xs text-slate-400">Total users</p>
          <p className="mt-2 text-xl font-bold text-white">{stats.totalUsers}</p>
        </article>
        <article className="rpg-panel-soft rounded-xl p-4">
          <p className="text-xs text-slate-400">Active users</p>
          <p className="mt-2 text-xl font-bold text-emerald-700">{stats.activeUsers}</p>
        </article>
        <article className="rpg-panel-soft rounded-xl p-4">
          <p className="text-xs text-slate-400">Suspended users</p>
          <p className="mt-2 text-xl font-bold text-rose-700">{stats.suspendedUsers}</p>
        </article>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <article className="rpg-panel-soft rounded-xl p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-cyan-100">
            <UserPlus className="h-4 w-4 text-blue-600" />
            Add user
          </h3>
          <div className="mt-3 space-y-3">
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Name"
              className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100"
            />
            <input
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Email"
              className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100"
            />
            <select
              value={role}
              onChange={(event) => setRole(event.target.value as Role)}
              className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100"
            >
              <option value="student">Student</option>
              <option value="instructor">Instructor</option>
              <option value="admin">Admin</option>
            </select>
            <button
              type="button"
              onClick={handleAddUser}
              className="rounded-lg bg-gradient-to-r from-cyan-500 to-violet-500 px-4 py-2 text-sm font-semibold text-white hover:brightness-110"
            >
              Create user
            </button>
          </div>
        </article>

        <article className="rpg-panel-soft rounded-xl p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-cyan-100">
            <Shield className="h-4 w-4 text-indigo-600" />
            Platform settings
          </h3>
          <div className="mt-3 space-y-3">
            <label className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-900/70 p-3 text-sm text-slate-100">
              <span>Enable local fallback when Oracle fails</span>
              <input
                type="checkbox"
                checked={settings.fallbackEnabled}
                onChange={() => handleSettingToggle("fallbackEnabled")}
              />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-900/70 p-3 text-sm text-slate-100">
              <span>Open self-registration</span>
              <input
                type="checkbox"
                checked={settings.registrationOpen}
                onChange={() => handleSettingToggle("registrationOpen")}
              />
            </label>
          </div>
        </article>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <article className="rpg-panel-soft rounded-xl p-4">
          <h3 className="text-sm font-semibold text-cyan-100">Guild Creation</h3>
          <div className="mt-3 space-y-3">
            <input
              value={guildName}
              onChange={(event) => setGuildName(event.target.value)}
              placeholder="Guild name"
              className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100"
            />
            <button
              type="button"
              onClick={handleCreateGuild}
              className="rounded-lg bg-gradient-to-r from-cyan-500 to-blue-500 px-4 py-2 text-sm font-semibold text-white"
            >
              Create guild
            </button>
          </div>
        </article>

        <article className="rpg-panel-soft rounded-xl p-4">
          <h3 className="text-sm font-semibold text-cyan-100">Invite Instructor To Guild</h3>
          <div className="mt-3 space-y-3">
            <select
              value={selectedGuildId}
              onChange={(event) => setSelectedGuildId(event.target.value)}
              className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100"
            >
              <option value="">Select guild</option>
              {guilds.map((guild) => (
                <option key={guild.id} value={guild.id}>
                  {guild.name}
                </option>
              ))}
            </select>
            <input
              value={instructorInviteEmail}
              onChange={(event) => setInstructorInviteEmail(event.target.value)}
              placeholder="Instructor email"
              className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100"
            />
            <button
              type="button"
              onClick={handleInviteInstructor}
              className="rounded-lg bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 py-2 text-sm font-semibold text-white"
            >
              Invite instructor
            </button>
            {guildStatus ? <p className="text-xs text-cyan-200">{guildStatus}</p> : null}
          </div>
        </article>
      </section>

      <section className="rpg-panel-soft rounded-xl p-4">
        <h3 className="text-sm font-semibold text-cyan-100">Guild Roster Snapshot</h3>
        {guilds.length === 0 ? (
          <p className="mt-2 text-sm text-slate-300">No guilds created yet.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-xs text-slate-200">
            {guilds.map((guild) => (
              <li key={guild.id} className="rounded border border-slate-700 bg-slate-900/70 p-3">
                <p className="font-semibold text-white">{guild.name}</p>
                <p className="mt-1 text-slate-300">
                  Instructors: {guild.instructorEmails.join(", ") || "-"}
                </p>
                <p className="text-slate-300">Students invited: {guild.studentEmails.length}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rpg-panel-soft rounded-xl p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-cyan-100">
          <UserCog className="h-4 w-4 text-emerald-600" />
          User controls
        </h3>
        <ul className="mt-3 space-y-2">
          {users.map((user) => (
            <li
              key={user.id}
              className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-900/70 p-3"
            >
              <div>
                <p className="text-sm font-semibold text-white">{user.name}</p>
                <p className="text-xs text-slate-300">
                  {user.email} · {user.role}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleUser(user.id)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                  user.active
                    ? "bg-rose-100 text-rose-700 hover:bg-rose-200"
                    : "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                }`}
              >
                {user.active ? "Suspend" : "Activate"}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="rpg-panel-soft rounded-xl p-4">
        <h3 className="text-sm font-semibold text-cyan-100">Recent audit log</h3>
        {auditLogs.length === 0 ? (
          <p className="mt-3 text-sm text-slate-300">No admin actions recorded yet.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm text-slate-200">
            {auditLogs.map((log) => (
              <li key={log.id} className="rounded-lg border border-slate-700 bg-slate-900/70 p-3">
                <p>{log.message}</p>
                <p className="mt-1 text-xs text-slate-400">{log.createdAt}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
