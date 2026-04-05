"use client";

import { useEffect, useMemo, useState } from "react";
import type { AnalysisResult } from "@/lib/analysis-engine";
import {
  computeItemLevel,
  generateDailyQuests,
  toLearnerClass,
  validateQuestPack,
  type QuestPack,
} from "@/lib/lexicon-engine";

interface KingdomQuestBoardProps {
  analysis: AnalysisResult;
  selectedClass?: string | null;
}

const SILLANG_KEY = "lexicon.sillang";
const GOLD_KEY = "lexicon.gold";
const SHOP_KEY = "lexicon.shop.inventory";
const JOB_SELECTION_KEY = "lexicon.selectedClass";

function todaySeed(): string {
  return new Date().toISOString().slice(0, 10);
}

function questPackKey(learnerClass: string): string {
  return `lexicon.questpack.${learnerClass}.${todaySeed()}`;
}

function readQuestPack(learnerClass: string, itemLevel: number): QuestPack {
  if (typeof window === "undefined") {
    return generateDailyQuests(toLearnerClass(learnerClass), itemLevel, todaySeed());
  }
  const key = questPackKey(learnerClass);
  const raw = window.localStorage.getItem(key);
  if (!raw) {
    const created = generateDailyQuests(toLearnerClass(learnerClass), itemLevel, todaySeed());
    window.localStorage.setItem(key, JSON.stringify(created));
    return created;
  }
  try {
    return validateQuestPack(JSON.parse(raw));
  } catch {
    const repaired = generateDailyQuests(toLearnerClass(learnerClass), itemLevel, todaySeed());
    window.localStorage.setItem(key, JSON.stringify(repaired));
    return repaired;
  }
}

function writeQuestPack(pack: QuestPack) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(questPackKey(pack.learnerClass), JSON.stringify(pack));
}

function readGold(): number {
  if (typeof window === "undefined") return 0;
  const raw = window.localStorage.getItem(GOLD_KEY);
  const parsed = raw ? Number(raw) : 0;
  return Number.isFinite(parsed) ? parsed : 0;
}

function readInventory(): Record<string, number> {
  if (typeof window === "undefined") return {};
  const raw = window.localStorage.getItem(SHOP_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, number>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeInventory(inv: Record<string, number>) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SHOP_KEY, JSON.stringify(inv));
}

export function KingdomQuestBoard({ analysis, selectedClass }: KingdomQuestBoardProps) {
  const baseItemLevel = useMemo(() => computeItemLevel(analysis.radarData), [analysis.radarData]);
  const [storedClass, setStoredClass] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(JOB_SELECTION_KEY);
  });
  const activeClass = selectedClass ?? storedClass ?? analysis.coreSoul;
  const [questPack, setQuestPack] = useState<QuestPack>(() =>
    readQuestPack(activeClass, baseItemLevel),
  );
  const [sillang, setSillang] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    const raw = window.localStorage.getItem(SILLANG_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) ? parsed : 0;
  });
  const [gold] = useState<number>(() => readGold());
  const [inventory, setInventory] = useState<Record<string, number>>(() => readInventory());

  const completedCount = questPack.quests.filter((quest) => quest.done).length;
  const effectiveItemLevel = baseItemLevel + completedCount;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const nextStored = window.localStorage.getItem(JOB_SELECTION_KEY);
    setStoredClass(nextStored);
  }, [selectedClass]);

  useEffect(() => {
    setQuestPack(readQuestPack(activeClass, baseItemLevel));
  }, [activeClass, baseItemLevel]);

  const toggleQuest = (id: string) => {
    let earnedSillang = 0;
    const next = {
      ...questPack,
      quests: questPack.quests.map((quest) => {
        if (quest.id !== id) return quest;
        if (!quest.done) earnedSillang += quest.rewardSillang;
        return { ...quest, done: !quest.done };
      }),
    };
    const nextSillang = sillang + earnedSillang;
    setQuestPack(next);
    setSillang(nextSillang);
    writeQuestPack(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(SILLANG_KEY, String(nextSillang));
    }
  };

  const buyItem = (itemName: string, costSillang: number) => {
    if (sillang < costSillang) return;
    const nextSillang = sillang - costSillang;
    const nextInventory = {
      ...inventory,
      [itemName]: (inventory[itemName] ?? 0) + 1,
    };
    setSillang(nextSillang);
    setInventory(nextInventory);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(SILLANG_KEY, String(nextSillang));
    }
    writeInventory(nextInventory);
  };

  return (
    <section className="rpg-panel-soft rounded-2xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-cyan-100">Kingdom of Lexicon: Daily Quests</h3>
        <p className="text-xs text-slate-300">
          Item Lv {effectiveItemLevel} · Sillang {sillang} · Gold {gold}
        </p>
      </div>

      <ul className="mt-3 space-y-2">
        {questPack.quests.map((quest) => (
          <li key={quest.id} className="rounded-lg border border-slate-700 bg-slate-900/80 p-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-white">{quest.title}</p>
                <p className="mt-1 text-xs text-slate-300">{quest.description}</p>
                <p className="mt-1 text-[11px] text-amber-300">
                  Reward: {quest.rewardSillang} Sillang · +{quest.rewardStatPoint} {quest.rewardStat}
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleQuest(quest.id)}
                className={`rounded px-2 py-1 text-[11px] font-semibold ${
                  quest.done
                    ? "bg-emerald-500/20 text-emerald-200"
                    : "bg-cyan-500/20 text-cyan-200"
                }`}
              >
                {quest.done ? "Completed" : "Mark complete"}
              </button>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-4 rounded-lg border border-slate-700 bg-slate-900/70 p-3">
        <p className="text-sm font-semibold text-cyan-100">Item Shop</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => buyItem("Revive Potion", 45)}
            className="rounded border border-slate-600 px-3 py-2 text-left text-xs text-slate-200 hover:bg-slate-800"
          >
            Revive Potion (45 Sillang)
            <span className="mt-1 block text-[11px] text-slate-400">
              Owned: {inventory["Revive Potion"] ?? 0}
            </span>
          </button>
          <button
            type="button"
            onClick={() => buyItem("Oracle Lens", 30)}
            className="rounded border border-slate-600 px-3 py-2 text-left text-xs text-slate-200 hover:bg-slate-800"
          >
            Oracle Lens (30 Sillang)
            <span className="mt-1 block text-[11px] text-slate-400">
              Owned: {inventory["Oracle Lens"] ?? 0}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
