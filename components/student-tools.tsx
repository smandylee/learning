"use client";

import { useEffect, useState } from "react";

const STUDENT_GOAL_KEY = "smartlearn.student.weekly-goal";
const STUDENT_REFLECTION_KEY = "smartlearn.student.reflection";

export function StudentTools() {
  const [goal, setGoal] = useState("");
  const [reflection, setReflection] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    setGoal(window.localStorage.getItem(STUDENT_GOAL_KEY) ?? "");
    setReflection(window.localStorage.getItem(STUDENT_REFLECTION_KEY) ?? "");
  }, []);

  const handleSave = () => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STUDENT_GOAL_KEY, goal);
    window.localStorage.setItem(STUDENT_REFLECTION_KEY, reflection);
  };

  return (
    <section className="rpg-panel-soft rounded-2xl p-5 backdrop-blur sm:p-6">
      <h2 className="text-lg font-semibold text-white">Adventurer quest log</h2>
      <p className="mt-1 text-sm text-slate-300">
        Record your active quest and reflection notes to turn insight into real growth.
      </p>

      <div className="mt-4 space-y-3">
        <input
          value={goal}
          onChange={(event) => setGoal(event.target.value)}
          placeholder="Main quest this week (e.g. clear 3 logic dungeons)"
          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100"
        />
        <textarea
          value={reflection}
          onChange={(event) => setReflection(event.target.value)}
          placeholder="Battle log (where you got stuck, what strategy worked)"
          className="h-24 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100"
        />
        <button
          type="button"
          onClick={handleSave}
          className="rounded-lg bg-gradient-to-r from-cyan-500 to-violet-500 px-4 py-2 text-sm font-semibold text-white hover:brightness-110"
        >
          Save Quest Log
        </button>
      </div>
    </section>
  );
}
