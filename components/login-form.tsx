"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authenticate, getDemoLoginHints, setCurrentUser } from "@/lib/auth-session";
import { roleRouteMap } from "@/lib/roles";

export function LoginForm() {
  const router = useRouter();
  const demoHints = getDemoLoginHints();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const user = authenticate(email, password);
    if (!user) {
      setError("Invalid email or password. Please use a demo account.");
      setIsSubmitting(false);
      return;
    }

    setCurrentUser(user);
    router.push(roleRouteMap[user.role]);
  };

  return (
    <section className="rpg-panel w-full rounded-2xl p-6 sm:p-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-cyan-200">
          The Kingdom of Lexicon
        </p>
        <h1 className="rpg-title-glow text-2xl font-bold text-white sm:text-3xl">
          Enter the Guild Gate
        </h1>
        <p className="text-sm text-slate-300">
          Students join as Adventurers, and instructors join as Guild Masters to run learning missions.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-3">
        <input
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Guild Email"
          className="w-full rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-sm text-slate-100"
        />
        <input
          type="password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Arcane Password"
          className="w-full rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-sm text-slate-100"
        />
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-lg bg-gradient-to-r from-cyan-500 to-violet-500 px-4 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:bg-slate-400"
        >
          {isSubmitting ? "Opening portal..." : "Enter Kingdom"}
        </button>
        {error && (
          <p className="rounded-lg border border-rose-400/40 bg-rose-500/10 p-3 text-sm text-rose-200">
            {error}
          </p>
        )}
      </form>

      <article className="rpg-panel-soft mt-6 rounded-xl p-4">
        <h2 className="text-sm font-semibold text-cyan-100">Guild Access Scroll</h2>
        <ul className="mt-2 space-y-2 text-xs text-slate-300">
          {demoHints.map((hint) => (
            <li key={hint.role}>
              <span className="font-semibold text-cyan-200">{hint.role.toUpperCase()}</span> · {hint.email} /{" "}
              {hint.password}
            </li>
          ))}
        </ul>
      </article>
    </section>
  );
}
