"use client";

import { useEffect, useMemo, useState } from "react";
import { Users, WandSparkles, Swords } from "lucide-react";
import {
  buildPartyRecommendations,
  generatePartyQuest,
  weakestGuildStat,
  type GuildMember,
} from "@/lib/lexicon-engine";
import { publishGuildMission, readGuildMissions } from "@/lib/guild-mission-storage";
import { recordInstructorDecision } from "@/lib/learning-analytics";
import {
  listStoredQuestPacks,
  todaySeed,
  writeStoredQuestPack,
  type StoredQuestPackEntry,
} from "@/lib/student-quest-storage";
import {
  getStudentProfile,
  listStudentProfiles,
  patchStudentProfile,
  type StudentProfile,
} from "@/lib/student-profile";
import { readMaskNameSetting } from "@/lib/privacy-settings";
import {
  readLessonScenarios,
  upsertLessonScenario,
  type LessonScenario,
} from "@/lib/lesson-scenario-storage";
import {
  deleteScenarioTemplate,
  readScenarioTemplates,
  upsertScenarioTemplate,
  type ScenarioTemplate,
} from "@/lib/scenario-template-storage";
import { pushQuestReminders } from "@/lib/quest-reminder-storage";
import { findDemoAccountByEmail, getCurrentUser } from "@/lib/auth-session";
import {
  inviteStudentToGuild,
  listGuildsForInstructor,
  type GuildRoster,
} from "@/lib/guild-roster";

const demoMembers: GuildMember[] = [
  {
    id: "m1",
    name: "Ava",
    guild: "English Speaking Guild",
    learnerClass: "Verbal Knight",
    itemLevel: 710,
    stats: { Vocabulary: 62, Speaking: 84, Grammar: 58, Listening: 78 },
  },
  {
    id: "m2",
    name: "Ethan",
    guild: "English Speaking Guild",
    learnerClass: "Syntax Mage",
    itemLevel: 725,
    stats: { Vocabulary: 70, Speaking: 60, Grammar: 82, Listening: 66 },
  },
  {
    id: "m3",
    name: "Mia",
    guild: "TOEIC 800 Guild",
    learnerClass: "Chronomancer",
    itemLevel: 755,
    stats: { Vocabulary: 80, Speaking: 58, Grammar: 74, Listening: 79 },
  },
  {
    id: "m4",
    name: "Noah",
    guild: "TOEIC 800 Guild",
    learnerClass: "Creative Bard",
    itemLevel: 690,
    stats: { Vocabulary: 64, Speaking: 69, Grammar: 61, Listening: 65 },
  },
];

function csvEscape(v: string): string {
  return `"${v.replaceAll("\"", "\"\"")}"`;
}

interface QuestReviewRow {
  storageKey: string;
  userId: string;
  studentName: string;
  learnerClass: string;
  date: string;
  questId: string;
  questTitle: string;
  questDescription: string;
  submissionText: string;
  rewardSillang: number;
  rewardStatPoint: number;
  reviewStatus: "pending" | "redo" | "approved";
  reviewedAt: string | null;
  reviewNote: string;
}

interface LessonDraftApiResponse {
  source: "vertex" | "local-fallback";
  fallbackReason: string | null;
  title: string;
  objectives: string[];
  activities: string[];
  assessment: string[];
}

interface ReflectionApiResponse {
  source: "vertex" | "local-fallback";
  fallbackReason: string | null;
  summary: string;
  actionItems: string[];
}

interface QuestCompletionRow {
  userId: string;
  studentName: string;
  learnerClass: string;
  assigned: number;
  submitted: number;
  approved: number;
  redo: number;
  pending: number;
  notSubmitted: number;
}

export function InstructorWorkspace() {
  const [guildFilter, setGuildFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [partyHints, setPartyHints] = useState<string[]>([]);
  const [partyMemberIds, setPartyMemberIds] = useState<string[]>([]);
  const [specialRewardGold, setSpecialRewardGold] = useState(0);
  const [missionPublishStatus, setMissionPublishStatus] = useState<string | null>(null);
  const [reviewRows, setReviewRows] = useState<QuestReviewRow[]>([]);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [scenarioTopic, setScenarioTopic] = useState("English discussion strategies");
  const [scenarioLevel, setScenarioLevel] = useState("Intermediate");
  const [scenarioDuration, setScenarioDuration] = useState(50);
  const [isGeneratingScenario, setIsGeneratingScenario] = useState(false);
  const [scenarioDraft, setScenarioDraft] = useState<LessonDraftApiResponse | null>(null);
  const [scenarioStatus, setScenarioStatus] = useState<string | null>(null);
  const [savedScenarios, setSavedScenarios] = useState<LessonScenario[]>([]);
  const [editableTitle, setEditableTitle] = useState("");
  const [editableObjectives, setEditableObjectives] = useState("");
  const [editableActivities, setEditableActivities] = useState("");
  const [editableAssessment, setEditableAssessment] = useState("");
  const [templateName, setTemplateName] = useState("");
  const [templates, setTemplates] = useState<ScenarioTemplate[]>([]);
  const [templateStatus, setTemplateStatus] = useState<string | null>(null);
  const [showOnlyNotSubmitted, setShowOnlyNotSubmitted] = useState(false);
  const [reminderStatus, setReminderStatus] = useState<string | null>(null);
  const [notificationMode, setNotificationMode] = useState<"all-filtered" | "not-submitted">(
    "all-filtered",
  );
  const [notificationMessage, setNotificationMessage] = useState(
    "Class announcement: Please check your mission board and submit today's quest.",
  );
  const [notificationStatus, setNotificationStatus] = useState<string | null>(null);
  const [instructorGuilds, setInstructorGuilds] = useState<GuildRoster[]>([]);
  const [selectedInstructorGuildId, setSelectedInstructorGuildId] = useState("");
  const [studentInviteEmail, setStudentInviteEmail] = useState("");
  const [guildInviteStatus, setGuildInviteStatus] = useState<string | null>(null);
  const [reflection, setReflection] = useState<ReflectionApiResponse | null>(null);
  const [isGeneratingReflection, setIsGeneratingReflection] = useState(false);

  const refreshReviewRows = () => {
    const profileMap = new Map<string, StudentProfile>();
    listStudentProfiles().forEach((profile) => profileMap.set(profile.userId, profile));
    const rows: QuestReviewRow[] = [];
    listStoredQuestPacks().forEach((entry) => {
      entry.pack.quests.forEach((quest) => {
        if (!quest.submission) return;
        if (
          quest.reviewStatus !== "pending" &&
          quest.reviewStatus !== "redo" &&
          quest.reviewStatus !== "approved"
        ) {
          return;
        }
        const profile = profileMap.get(entry.userId);
        const maskName = readMaskNameSetting(entry.userId);
        rows.push({
          storageKey: entry.storageKey,
          userId: entry.userId,
          studentName: maskName ? `Learner-${entry.userId.slice(-4)}` : profile?.name ?? entry.userId,
          learnerClass: profile?.learnerClass ?? entry.pack.learnerClass,
          date: entry.date,
          questId: quest.id,
          questTitle: quest.title,
          questDescription: quest.description,
          submissionText: quest.submission?.text ?? "(multiple-choice submission)",
          rewardSillang: quest.rewardSillang,
          rewardStatPoint: quest.rewardStatPoint,
          reviewStatus: quest.reviewStatus,
          reviewedAt: quest.reviewedAt,
          reviewNote: quest.reviewNote,
        });
      });
    });
    rows.sort((a, b) => `${b.date}${b.questId}`.localeCompare(`${a.date}${a.questId}`));
    setReviewRows(rows);
  };

  useEffect(() => {
    refreshReviewRows();
    setSavedScenarios(readLessonScenarios());
    setTemplates(readScenarioTemplates());
    const me = getCurrentUser();
    const guilds = me ? listGuildsForInstructor(me.email) : [];
    setInstructorGuilds(guilds);
    if (guilds.length > 0) setSelectedInstructorGuildId(guilds[0].id);
  }, []);

  const members = useMemo<GuildMember[]>(() => {
    const selectedGuild = instructorGuilds.find((guild) => guild.id === selectedInstructorGuildId);
    const invitedStudentIds = new Set(
      (selectedGuild?.studentEmails ?? [])
        .map((email) => findDemoAccountByEmail(email))
        .filter((account) => account !== null)
        .map((account) => account.id),
    );

    const fromProfiles = listStudentProfiles().map((profile) => ({
      id: profile.userId,
      name: profile.name,
      guild: selectedGuild?.name ?? "English Speaking Guild",
      learnerClass: profile.learnerClass,
      itemLevel: profile.itemLevel,
      stats: { Vocabulary: 70, Speaking: 70, Grammar: 70, Listening: 70 },
    }));
    const byId = new Map<string, GuildMember>();
    [...fromProfiles, ...demoMembers].forEach((member) => {
      byId.set(member.id, member);
    });
    const allMembers = Array.from(byId.values());
    if (!selectedGuild) return allMembers;
    return allMembers.filter((member) => invitedStudentIds.has(member.id));
  }, [reviewRows.length, instructorGuilds, selectedInstructorGuildId]);

  const guildOptions = useMemo(
    () => Array.from(new Set(members.map((m) => m.guild))),
    [members],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter((m) => {
      const byGuild = guildFilter === "all" || m.guild === guildFilter;
      const byQuery =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.learnerClass.toLowerCase().includes(q);
      return byGuild && byQuery;
    });
  }, [members, guildFilter, query]);

  const avgItemLevel = useMemo(() => {
    if (!filtered.length) return 0;
    return Math.round(filtered.reduce((sum, m) => sum + m.itemLevel, 0) / filtered.length);
  }, [filtered]);

  const weakestStat = useMemo(() => weakestGuildStat(filtered), [filtered]);
  const selectedParty = useMemo(
    () => members.filter((m) => partyMemberIds.includes(m.id)),
    [members, partyMemberIds],
  );
  const partyQuest = useMemo(() => generatePartyQuest(selectedParty), [selectedParty]);

  const exportCsv = () => {
    const rows = [
      ["guild", "name", "class", "itemLevel"].map(csvEscape).join(","),
      ...filtered.map((m) =>
        [m.guild, m.name, m.learnerClass, String(m.itemLevel)].map(csvEscape).join(","),
      ),
    ].join("\n");
    const blob = new Blob([rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "guild-report.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const exportPdf = () => {
    const html = `
      <html><head><title>Guild Report</title>
      <style>
      body{font-family:Arial;padding:24px;color:#0f172a}
      table{width:100%;border-collapse:collapse;margin-top:8px}
      td,th{border:1px solid #cbd5e1;padding:8px;font-size:12px}
      th{background:#f1f5f9}
      </style></head><body>
      <h1>The Kingdom of Lexicon · Guild Report</h1>
      <p>Average Item Level: ${avgItemLevel} | Weakest Stat: ${weakestStat}</p>
      <table><thead><tr><th>Guild</th><th>Name</th><th>Class</th><th>Item Level</th></tr></thead>
      <tbody>
      ${filtered
        .map(
          (m) =>
            `<tr><td>${m.guild}</td><td>${m.name}</td><td>${m.learnerClass}</td><td>${m.itemLevel}</td></tr>`,
        )
        .join("")}
      </tbody></table></body></html>
    `;
    const win = window.open("", "_blank", "noopener,noreferrer,width=960,height=720");
    if (!win) return;
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.print();
  };

  const togglePartyMember = (memberId: string) => {
    setPartyMemberIds((prev) => {
      if (prev.includes(memberId)) return prev.filter((id) => id !== memberId);
      if (prev.length >= 4) return prev;
      return [...prev, memberId];
    });
  };

  const grantSpecialGold = () => {
    if (!partyQuest.rewardGold) return;
    if (typeof window === "undefined") return;
    const raw = window.localStorage.getItem("lexicon.gold");
    const current = raw ? Number(raw) : 0;
    const next = (Number.isFinite(current) ? current : 0) + partyQuest.rewardGold;
    window.localStorage.setItem("lexicon.gold", String(next));
    setSpecialRewardGold(next);
  };

  const publishPartyMission = () => {
    if (selectedParty.length < 4 || !partyQuest.rewardGold) {
      setMissionPublishStatus("A full 4-member party is required to publish a guild mission.");
      return;
    }
    publishGuildMission({
      title: partyQuest.title,
      objective: partyQuest.objective,
      rewardGold: partyQuest.rewardGold,
      roleHints: partyQuest.roleHints,
      assignedUserIds: selectedParty.map((member) => member.id),
      roleAssignments: Object.fromEntries(
        selectedParty.map((member, index) => [member.id, partyQuest.roleHints[index] ?? member.learnerClass]),
      ),
      contributionScores: Object.fromEntries(
        selectedParty.map((member) => [member.id, 0]),
      ),
      contributionLogs: [],
      createdBy: "guild-master",
    });
    setMissionPublishStatus(
      `Guild mission published: ${selectedParty.map((member) => member.name).join(", ")}`,
    );
  };

  const applyReviewDecision = (
    row: QuestReviewRow,
    decision: "approved" | "redo",
  ) => {
    const entries = listStoredQuestPacks();
    const targetEntry = entries.find((entry) => entry.storageKey === row.storageKey);
    if (!targetEntry) return;

    let shouldReward = false;
    const noteKey = `${row.storageKey}:${row.questId}`;
    const note = (reviewNotes[noteKey] ?? "").trim();
    const targetQuest = targetEntry.pack.quests.find((quest) => quest.id === row.questId);
    const updatedPack = {
      ...targetEntry.pack,
      quests: targetEntry.pack.quests.map((quest) => {
        if (quest.id !== row.questId) return quest;
        if (decision === "approved") {
          if (quest.reviewStatus !== "approved" && !quest.done) {
            shouldReward = true;
          }
          return {
            ...quest,
            done: true,
            reviewStatus: "approved" as const,
            reviewNote: note,
            reviewedAt: new Date().toISOString(),
            reviewedBy: "guild-master",
          };
        }
        return {
          ...quest,
          done: false,
          reviewStatus: "redo" as const,
          reviewNote: note || "Please strengthen English expression accuracy and resubmit.",
          reviewedAt: new Date().toISOString(),
          reviewedBy: "guild-master",
        };
      }),
    };

    const nextEntry: StoredQuestPackEntry = {
      ...targetEntry,
      pack: updatedPack,
    };
    writeStoredQuestPack(nextEntry);

    if (decision === "approved" && shouldReward) {
      const profile = getStudentProfile(row.userId);
      patchStudentProfile(row.userId, {
        sillang: (profile?.sillang ?? 0) + row.rewardSillang,
        itemLevel: (profile?.itemLevel ?? 1000) + row.rewardStatPoint,
      });
    }
    if (targetQuest) {
      recordInstructorDecision(row.userId, targetQuest, decision, note);
    }
    refreshReviewRows();
  };

  const generateScenarioDraft = async () => {
    setIsGeneratingScenario(true);
    setScenarioStatus(null);
    try {
      const response = await fetch("/api/lesson-plan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-smartlearn-role": "instructor",
        },
        body: JSON.stringify({
          topic: scenarioTopic,
          level: scenarioLevel,
          durationMinutes: scenarioDuration,
        }),
      });
      if (!response.ok) throw new Error("Lesson draft request failed.");
      const data = (await response.json()) as LessonDraftApiResponse;
      setScenarioDraft(data);
      setEditableTitle(data.title);
      setEditableObjectives(data.objectives.join("\n"));
      setEditableActivities(data.activities.join("\n"));
      setEditableAssessment(data.assessment.join("\n"));
      setScenarioStatus(
        data.source === "vertex"
          ? "AI draft generated successfully."
          : `Local draft generated (${data.fallbackReason ?? "fallback"}).`,
      );
    } catch (error) {
      setScenarioStatus(error instanceof Error ? error.message : "Unknown scenario error.");
    } finally {
      setIsGeneratingScenario(false);
    }
  };

  const saveScenarioDraft = () => {
    if (!scenarioDraft) return;
    const parseLines = (value: string) =>
      value
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
    const scenario: LessonScenario = {
      id: `scenario-${Date.now()}`,
      title: editableTitle.trim() || scenarioDraft.title,
      topic: scenarioTopic,
      level: scenarioLevel,
      durationMinutes: scenarioDuration,
      objectives: parseLines(editableObjectives),
      activities: parseLines(editableActivities),
      assessment: parseLines(editableAssessment),
      aiSource: scenarioDraft.source,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const next = upsertLessonScenario(scenario);
    setSavedScenarios(next);
    setScenarioStatus("Scenario saved.");
  };

  const saveAsTemplate = () => {
    if (!editableTitle.trim()) {
      setTemplateStatus("Template title is required.");
      return;
    }
    const parseLines = (value: string) =>
      value
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
    const template: ScenarioTemplate = {
      id: `template-${Date.now()}`,
      name: templateName.trim() || editableTitle.trim(),
      topic: scenarioTopic,
      level: scenarioLevel,
      durationMinutes: scenarioDuration,
      objectives: parseLines(editableObjectives),
      activities: parseLines(editableActivities),
      assessment: parseLines(editableAssessment),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const next = upsertScenarioTemplate(template);
    setTemplates(next);
    setTemplateStatus(`Template saved: ${template.name}`);
    setTemplateName("");
  };

  const applyTemplate = (template: ScenarioTemplate) => {
    setScenarioTopic(template.topic);
    setScenarioLevel(template.level);
    setScenarioDuration(template.durationMinutes);
    setEditableTitle(template.name);
    setEditableObjectives(template.objectives.join("\n"));
    setEditableActivities(template.activities.join("\n"));
    setEditableAssessment(template.assessment.join("\n"));
    setScenarioDraft({
      source: "local-fallback",
      fallbackReason: null,
      title: template.name,
      objectives: template.objectives,
      activities: template.activities,
      assessment: template.assessment,
    });
    setTemplateStatus(`Template applied: ${template.name}`);
  };

  const removeTemplate = (templateId: string) => {
    const next = deleteScenarioTemplate(templateId);
    setTemplates(next);
    setTemplateStatus("Template removed.");
  };

  const generateReflection = async () => {
    setIsGeneratingReflection(true);
    try {
      const response = await fetch("/api/reflection", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-smartlearn-role": "instructor",
        },
        body: JSON.stringify({
          totalMembers: filtered.length,
          pendingReviews: pendingReviews.length,
          approvedCount: reviewedHistory.filter((row) => row.reviewStatus === "approved").length,
          redoCount: reviewedHistory.filter((row) => row.reviewStatus === "redo").length,
          weakestStat,
        }),
      });
      if (!response.ok) throw new Error("Reflection request failed.");
      const data = (await response.json()) as ReflectionApiResponse;
      setReflection(data);
    } finally {
      setIsGeneratingReflection(false);
    }
  };

  const pendingReviews = reviewRows.filter((row) => row.reviewStatus === "pending");
  const reviewedHistory = reviewRows.filter((row) => row.reviewStatus !== "pending").slice(0, 8);
  const contributionBoard = useMemo(() => {
    const missions = readGuildMissions().filter((mission) => mission.status === "active");
    const rows: Array<{ studentName: string; missionTitle: string; score: number; role: string }> = [];
    missions.forEach((mission) => {
      mission.assignedUserIds.forEach((userId) => {
        const profile = getStudentProfile(userId);
        const masked = readMaskNameSetting(userId);
        rows.push({
          studentName: masked ? `Learner-${userId.slice(-4)}` : profile?.name ?? userId,
          missionTitle: mission.title,
          score: mission.contributionScores[userId] ?? 0,
          role: mission.roleAssignments[userId] ?? "Contributor",
        });
      });
    });
    return rows.sort((a, b) => b.score - a.score);
  }, [reviewRows.length, missionPublishStatus]);

  const completionBoard = useMemo<QuestCompletionRow[]>(() => {
    const targetDate = todaySeed();
    const stored = listStoredQuestPacks().filter((entry) => entry.date === targetDate);
    const byUser = new Map(stored.map((entry) => [entry.userId, entry]));

    return filtered
      .map((member) => {
        const entry = byUser.get(member.id);
        const quests = entry?.pack.quests ?? [];
        const masked = readMaskNameSetting(member.id);
        const assigned = quests.length;
        const submitted = quests.filter((quest) => quest.submission !== null).length;
        const approved = quests.filter((quest) => quest.reviewStatus === "approved").length;
        const redo = quests.filter((quest) => quest.reviewStatus === "redo").length;
        const pending = quests.filter((quest) => quest.reviewStatus === "pending").length;
        const notSubmitted = assigned - submitted;
        return {
          userId: member.id,
          studentName: masked ? `Learner-${member.id.slice(-4)}` : member.name,
          learnerClass: member.learnerClass,
          assigned,
          submitted,
          approved,
          redo,
          pending,
          notSubmitted: Math.max(0, notSubmitted),
        };
      })
      .sort((a, b) => b.submitted - a.submitted || b.approved - a.approved);
  }, [filtered, reviewRows.length]);

  const completionBoardView = useMemo(
    () =>
      showOnlyNotSubmitted
        ? completionBoard.filter((row) => row.notSubmitted > 0)
        : completionBoard,
    [completionBoard, showOnlyNotSubmitted],
  );

  const remindNotSubmitted = () => {
    const targets = completionBoard.filter((row) => row.notSubmitted > 0);
    if (targets.length === 0) {
      setReminderStatus("No pending students for reminder.");
      return;
    }
    const names = targets.map((row) => row.studentName).join(", ");
    const sent = pushQuestReminders(
      targets.map((row) => row.userId),
      "You still have incomplete daily quests. Please complete and submit them today.",
    );
    setReminderStatus(
      `Reminder sent to ${sent} student(s): ${names}`,
    );
  };

  const sendManualNotification = () => {
    const targets =
      notificationMode === "not-submitted"
        ? completionBoard.filter((row) => row.notSubmitted > 0)
        : filtered.map((member) => ({
            userId: member.id,
            studentName: member.name,
          }));
    if (!targets.length) {
      setNotificationStatus("No target students for this notification mode.");
      return;
    }
    const sent = pushQuestReminders(
      targets.map((row) => row.userId),
      notificationMessage,
    );
    setNotificationStatus(`Notification sent to ${sent} student(s).`);
  };

  const inviteStudentToSelectedGuild = () => {
    if (!selectedInstructorGuildId || !studentInviteEmail.trim()) {
      setGuildInviteStatus("Select guild and enter student email first.");
      return;
    }
    const updated = inviteStudentToGuild(selectedInstructorGuildId, studentInviteEmail);
    if (!updated) {
      setGuildInviteStatus("Guild not found for student invitation.");
      return;
    }
    setStudentInviteEmail("");
    setGuildInviteStatus(`Student invited to ${updated.name}.`);
    const me = getCurrentUser();
    const guilds = me ? listGuildsForInstructor(me.email) : [];
    setInstructorGuilds(guilds);
  };

  return (
    <div className="space-y-6">
      <section className="rpg-panel-soft rounded-xl p-4">
        <div className="grid gap-3 md:grid-cols-4">
          <div className="rounded-lg border border-slate-700 bg-slate-900/70 p-3">
            <p className="text-xs text-slate-400">Guild Members</p>
            <p className="mt-1 flex items-center gap-2 text-lg font-bold text-white">
              <Users className="h-4 w-4 text-cyan-300" />
              {filtered.length}
            </p>
          </div>
          <div className="rounded-lg border border-slate-700 bg-slate-900/70 p-3">
            <p className="text-xs text-slate-400">Average Item Level</p>
            <p className="mt-1 text-lg font-bold text-emerald-300">{avgItemLevel}</p>
          </div>
          <div className="rounded-lg border border-slate-700 bg-slate-900/70 p-3">
            <p className="text-xs text-slate-400">Weakest Stat</p>
            <p className="mt-1 text-lg font-bold text-amber-300">{weakestStat}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={exportCsv}
              className="rounded-lg border border-slate-500 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800"
            >
              CSV
            </button>
            <button
              type="button"
              onClick={exportPdf}
              className="rounded-lg bg-gradient-to-r from-cyan-500 to-violet-500 px-3 py-2 text-xs font-semibold text-white"
            >
              PDF
            </button>
          </div>
        </div>
      </section>

      <section className="rpg-panel-soft rounded-xl p-4">
        <h3 className="text-sm font-semibold text-cyan-100">Guild Filters</h3>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by learner or class"
            className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100"
          />
          <select
            value={guildFilter}
            onChange={(e) => setGuildFilter(e.target.value)}
            className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100"
          >
            <option value="all">All guilds</option>
            {guildOptions.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setPartyHints(buildPartyRecommendations(filtered))}
            className="rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-3 py-2 text-sm font-semibold text-cyan-100"
          >
            Run AI Party Matcher
          </button>
        </div>
      </section>

      <section className="rpg-panel-soft rounded-xl p-4">
        <h3 className="text-sm font-semibold text-cyan-100">Guild Invitation Center</h3>
        <div className="mt-3 grid gap-2 md:grid-cols-[220px_1fr_auto]">
          <select
            value={selectedInstructorGuildId}
            onChange={(event) => setSelectedInstructorGuildId(event.target.value)}
            className="rounded border border-slate-600 bg-slate-900 px-3 py-2 text-xs text-slate-100"
          >
            <option value="">Select guild</option>
            {instructorGuilds.map((guild) => (
              <option key={guild.id} value={guild.id}>
                {guild.name}
              </option>
            ))}
          </select>
          <input
            value={studentInviteEmail}
            onChange={(event) => setStudentInviteEmail(event.target.value)}
            placeholder="Student email"
            className="rounded border border-slate-600 bg-slate-900 px-3 py-2 text-xs text-slate-100"
          />
          <button
            type="button"
            onClick={inviteStudentToSelectedGuild}
            className="rounded border border-cyan-400/50 bg-cyan-500/20 px-3 py-2 text-xs font-semibold text-cyan-100"
          >
            Invite student
          </button>
        </div>
        {guildInviteStatus ? <p className="mt-2 text-xs text-cyan-200">{guildInviteStatus}</p> : null}
      </section>

      <section className="rpg-panel-soft rounded-xl p-4">
        <h3 className="text-sm font-semibold text-cyan-100">Student Quest Completion Status (Today)</h3>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <label className="inline-flex items-center gap-2 text-slate-300">
            <input
              type="checkbox"
              checked={showOnlyNotSubmitted}
              onChange={(event) => setShowOnlyNotSubmitted(event.target.checked)}
            />
            Show only not-submitted students
          </label>
          <button
            type="button"
            onClick={remindNotSubmitted}
            className="rounded border border-amber-400/50 bg-amber-500/20 px-2 py-1 font-semibold text-amber-100"
          >
            Send reminder
          </button>
          {reminderStatus ? <span className="text-cyan-200">{reminderStatus}</span> : null}
        </div>
        {completionBoardView.length === 0 ? (
          <p className="mt-2 text-sm text-slate-300">No students found for status tracking.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full text-left text-xs text-slate-200">
              <thead>
                <tr className="border-b border-slate-700 text-slate-400">
                  <th className="px-2 py-2">Student</th>
                  <th className="px-2 py-2">Class</th>
                  <th className="px-2 py-2">Assigned</th>
                  <th className="px-2 py-2">Submitted</th>
                  <th className="px-2 py-2">Approved</th>
                  <th className="px-2 py-2">Pending</th>
                  <th className="px-2 py-2">Redo</th>
                  <th className="px-2 py-2">Not submitted</th>
                </tr>
              </thead>
              <tbody>
                {completionBoardView.map((row) => (
                  <tr key={row.userId} className="border-b border-slate-800/80">
                    <td className="px-2 py-2 font-medium text-white">{row.studentName}</td>
                    <td className="px-2 py-2">{row.learnerClass}</td>
                    <td className="px-2 py-2">{row.assigned}</td>
                    <td className="px-2 py-2 text-cyan-200">{row.submitted}</td>
                    <td className="px-2 py-2 text-emerald-300">{row.approved}</td>
                    <td className="px-2 py-2 text-amber-300">{row.pending}</td>
                    <td className="px-2 py-2 text-rose-300">{row.redo}</td>
                    <td className="px-2 py-2">{row.notSubmitted}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rpg-panel-soft rounded-xl p-4">
        <h3 className="text-sm font-semibold text-cyan-100">Send Student Notification</h3>
        <div className="mt-3 grid gap-2 md:grid-cols-[220px_1fr_auto]">
          <select
            value={notificationMode}
            onChange={(event) =>
              setNotificationMode(event.target.value as "all-filtered" | "not-submitted")
            }
            className="rounded border border-slate-600 bg-slate-900 px-3 py-2 text-xs text-slate-100"
          >
            <option value="all-filtered">All filtered students</option>
            <option value="not-submitted">Only not-submitted students</option>
          </select>
          <input
            value={notificationMessage}
            onChange={(event) => setNotificationMessage(event.target.value)}
            placeholder="Notification message"
            className="rounded border border-slate-600 bg-slate-900 px-3 py-2 text-xs text-slate-100"
          />
          <button
            type="button"
            onClick={sendManualNotification}
            className="rounded border border-cyan-400/50 bg-cyan-500/20 px-3 py-2 text-xs font-semibold text-cyan-100"
          >
            Send
          </button>
        </div>
        {notificationStatus ? <p className="mt-2 text-xs text-cyan-200">{notificationStatus}</p> : null}
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <article className="rpg-panel-soft rounded-xl p-4">
          <h3 className="text-sm font-semibold text-cyan-100">Guild Member Strategy Board</h3>
          <ul className="mt-3 space-y-2">
            {filtered.map((member) => (
              <li
                key={member.id}
                className="rounded-lg border border-slate-700 bg-slate-900/80 p-3"
              >
                <p className="text-sm font-semibold text-white">{member.name}</p>
                <p className="text-xs text-slate-300">
                  {member.guild} · {member.learnerClass} · ILv {member.itemLevel}
                </p>
                <button
                  type="button"
                  onClick={() => togglePartyMember(member.id)}
                  className={`mt-2 rounded px-2 py-1 text-[11px] font-semibold ${
                    partyMemberIds.includes(member.id)
                      ? "bg-emerald-500/20 text-emerald-200"
                      : "bg-slate-700 text-slate-200"
                  }`}
                >
                  {partyMemberIds.includes(member.id) ? "Remove from party" : "Add to party"}
                </button>
              </li>
            ))}
          </ul>
        </article>

        <article className="rpg-panel-soft rounded-xl p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-cyan-100">
            <WandSparkles className="h-4 w-4" />
            AI Party Matcher Result
          </h3>
          {partyHints.length === 0 ? (
            <p className="mt-3 text-sm text-slate-300">
              Run party matching to see recommended discussion/task combinations.
            </p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm text-slate-200">
              {partyHints.map((hint) => (
                <li key={hint} className="rounded-lg border border-slate-700 bg-slate-900/80 p-3">
                  <span className="inline-flex items-start gap-2">
                    <Swords className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                    {hint}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>

      <section className="rpg-panel-soft rounded-xl p-4">
        <h3 className="text-sm font-semibold text-cyan-100">Party Forge (manual 4-member setup)</h3>
        <p className="mt-1 text-xs text-slate-300">
          Current selection: {selectedParty.map((m) => m.name).join(", ") || "No member selected"}{" "}
          ({selectedParty.length}/4)
        </p>
        <div className="mt-3 rounded-lg border border-slate-700 bg-slate-900/80 p-3">
          <p className="text-sm font-semibold text-white">{partyQuest.title}</p>
          <p className="mt-1 text-xs text-slate-300">{partyQuest.objective}</p>
          {partyQuest.roleHints.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs text-slate-300">
              {partyQuest.roleHints.map((hint) => (
                <li key={hint}>- {hint}</li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex items-center gap-2">
            <span className="text-xs text-amber-300">
            Co-op quest reward: {partyQuest.rewardGold} gold
            </span>
            <button
              type="button"
              onClick={grantSpecialGold}
              disabled={!partyQuest.rewardGold}
              className="rounded bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1 text-xs font-semibold text-white disabled:opacity-50"
            >
              Grant party reward
            </button>
            <button
              type="button"
              onClick={publishPartyMission}
              disabled={selectedParty.length < 4 || !partyQuest.rewardGold}
              className="rounded bg-gradient-to-r from-cyan-500 to-blue-500 px-3 py-1 text-xs font-semibold text-white disabled:opacity-50"
            >
              Publish guild mission
            </button>
            <span className="text-xs text-slate-400">Total granted gold: {specialRewardGold}</span>
          </div>
          {missionPublishStatus && (
            <p className="mt-2 text-xs text-cyan-200">{missionPublishStatus}</p>
          )}
        </div>
      </section>

      <section className="rpg-panel-soft rounded-xl p-4">
        <h3 className="text-sm font-semibold text-cyan-100">AI Lesson Scenario Builder</h3>
        <div className="mt-3 grid gap-3 md:grid-cols-4">
          <input
            value={scenarioTopic}
            onChange={(event) => setScenarioTopic(event.target.value)}
            placeholder="Lesson topic"
            className="rounded border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100"
          />
          <input
            value={scenarioLevel}
            onChange={(event) => setScenarioLevel(event.target.value)}
            placeholder="Target level"
            className="rounded border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100"
          />
          <input
            type="number"
            min={20}
            max={120}
            value={scenarioDuration}
            onChange={(event) => setScenarioDuration(Number(event.target.value))}
            className="rounded border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100"
          />
          <button
            type="button"
            onClick={generateScenarioDraft}
            disabled={isGeneratingScenario}
            className="rounded bg-gradient-to-r from-cyan-500 to-indigo-500 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            {isGeneratingScenario ? "Generating..." : "Generate AI draft"}
          </button>
        </div>

        {scenarioDraft ? (
          <div className="mt-3 rounded border border-slate-700 bg-slate-900/70 p-3">
            <input
              value={editableTitle}
              onChange={(event) => setEditableTitle(event.target.value)}
              className="w-full rounded border border-slate-600 bg-slate-900 px-2 py-1 text-sm font-semibold text-white"
            />
            <p className="mt-1 text-xs text-cyan-200">Source: {scenarioDraft.source}</p>
            <div className="mt-2 grid gap-2 md:grid-cols-3">
              <div>
                <p className="text-xs font-semibold text-slate-300">Objectives</p>
                <textarea
                  value={editableObjectives}
                  onChange={(event) => setEditableObjectives(event.target.value)}
                  className="mt-1 h-28 w-full rounded border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-slate-200"
                />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-300">Activities</p>
                <textarea
                  value={editableActivities}
                  onChange={(event) => setEditableActivities(event.target.value)}
                  className="mt-1 h-28 w-full rounded border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-slate-200"
                />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-300">Assessment</p>
                <textarea
                  value={editableAssessment}
                  onChange={(event) => setEditableAssessment(event.target.value)}
                  className="mt-1 h-28 w-full rounded border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-slate-200"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={saveScenarioDraft}
              className="mt-3 rounded bg-emerald-600/30 px-3 py-1 text-xs font-semibold text-emerald-100"
            >
              Save scenario
            </button>
          </div>
        ) : null}
        {scenarioStatus ? <p className="mt-2 text-xs text-cyan-200">{scenarioStatus}</p> : null}

        <div className="mt-3 rounded border border-slate-700 bg-slate-900/60 p-3">
          <h4 className="text-xs font-semibold text-cyan-100">Template Library</h4>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input
              value={templateName}
              onChange={(event) => setTemplateName(event.target.value)}
              placeholder="Template name"
              className="rounded border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-slate-100"
            />
            <button
              type="button"
              onClick={saveAsTemplate}
              className="rounded bg-emerald-600/30 px-2 py-1 text-xs font-semibold text-emerald-100"
            >
              Save as template
            </button>
          </div>
          {templateStatus ? <p className="mt-2 text-xs text-cyan-200">{templateStatus}</p> : null}
          {templates.length === 0 ? (
            <p className="mt-2 text-xs text-slate-300">No templates yet. Save your first reusable template.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-xs text-slate-200">
              {templates.slice(0, 8).map((template) => (
                <li
                  key={template.id}
                  className="flex items-center justify-between rounded border border-slate-700 bg-slate-900/80 px-2 py-1"
                >
                  <span className="truncate">
                    {template.name} · {template.level} · {template.durationMinutes} min
                  </span>
                  <span className="ml-2 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => applyTemplate(template)}
                      className="rounded bg-cyan-600/30 px-2 py-0.5 text-[11px] font-semibold text-cyan-100"
                    >
                      Apply
                    </button>
                    <button
                      type="button"
                      onClick={() => removeTemplate(template.id)}
                      className="rounded bg-rose-600/30 px-2 py-0.5 text-[11px] font-semibold text-rose-100"
                    >
                      Delete
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {savedScenarios.length > 0 ? (
          <ul className="mt-3 space-y-1 text-xs text-slate-300">
            {savedScenarios.slice(0, 4).map((scenario) => (
              <li key={scenario.id}>
                {scenario.title} · {scenario.level} · {scenario.durationMinutes} min
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="rpg-panel-soft rounded-xl p-4">
        <h3 className="text-sm font-semibold text-cyan-100">Team Contribution Scoreboard</h3>
        {contributionBoard.length === 0 ? (
          <p className="mt-2 text-sm text-slate-300">No active guild mission contributions yet.</p>
        ) : (
          <ul className="mt-3 space-y-1 text-xs text-slate-200">
            {contributionBoard.slice(0, 12).map((row) => (
              <li key={`${row.studentName}-${row.missionTitle}-${row.role}`}>
                {row.studentName} · {row.missionTitle} · {row.role} · score {row.score}/100
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rpg-panel-soft rounded-xl p-4">
        <h3 className="text-sm font-semibold text-cyan-100">AI Class Reflection Report</h3>
        <button
          type="button"
          onClick={generateReflection}
          disabled={isGeneratingReflection}
          className="mt-2 rounded bg-gradient-to-r from-violet-500 to-fuchsia-500 px-3 py-1 text-xs font-semibold text-white disabled:opacity-40"
        >
          {isGeneratingReflection ? "Generating..." : "Generate reflection"}
        </button>
        {reflection ? (
          <div className="mt-3 rounded border border-slate-700 bg-slate-900/70 p-3">
            <p className="text-xs text-cyan-200">Source: {reflection.source}</p>
            <p className="mt-1 text-sm text-slate-100">{reflection.summary}</p>
            <ul className="mt-2 space-y-1 text-xs text-slate-200">
              {reflection.actionItems.map((item) => (
                <li key={item}>- {item}</li>
              ))}
            </ul>
            {reflection.fallbackReason ? (
              <p className="mt-1 text-[11px] text-rose-200">Fallback reason: {reflection.fallbackReason}</p>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="rpg-panel-soft rounded-xl p-4">
        <h3 className="text-sm font-semibold text-cyan-100">
          Student Quest Review Queue (pending {pendingReviews.length})
        </h3>
        {pendingReviews.length === 0 ? (
          <p className="mt-2 text-sm text-slate-300">
            There are no student quests waiting for review.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {pendingReviews.map((row) => (
              <li key={`${row.storageKey}-${row.questId}`} className="rounded-lg border border-slate-700 bg-slate-900/80 p-3">
                <p className="text-sm font-semibold text-white">
                  {row.studentName} · {row.learnerClass} · {row.questTitle}
                </p>
                <p className="mt-1 text-xs text-slate-300">{row.questDescription}</p>
                <p className="mt-1 text-xs text-cyan-200">Submission: {row.submissionText || "(no response)"}</p>
                <textarea
                  value={reviewNotes[`${row.storageKey}:${row.questId}`] ?? ""}
                  onChange={(e) =>
                    setReviewNotes((prev) => ({
                      ...prev,
                      [`${row.storageKey}:${row.questId}`]: e.target.value,
                    }))
                  }
                  placeholder="Comment (optional): redo reason or approval feedback"
                  className="mt-2 h-16 w-full rounded border border-slate-600 bg-slate-950 px-2 py-1 text-xs text-slate-100"
                />
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => applyReviewDecision(row, "approved")}
                    className="rounded bg-emerald-600/30 px-3 py-1 text-xs font-semibold text-emerald-100"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => applyReviewDecision(row, "redo")}
                    className="rounded bg-rose-600/30 px-3 py-1 text-xs font-semibold text-rose-100"
                  >
                    Request redo
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rpg-panel-soft rounded-xl p-4">
        <h3 className="text-sm font-semibold text-cyan-100">Recent Review History</h3>
        {reviewedHistory.length === 0 ? (
          <p className="mt-2 text-sm text-slate-300">No review history yet.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-xs text-slate-200">
            {reviewedHistory.map((row) => (
              <li key={`${row.storageKey}-${row.questId}-history`} className="rounded border border-slate-700 bg-slate-900/70 p-2">
                {row.studentName} · {row.questTitle} ·{" "}
                {row.reviewStatus === "approved" ? "Approved" : "Redo"} ·{" "}
                {row.reviewedAt ? new Date(row.reviewedAt).toLocaleString() : "-"}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
