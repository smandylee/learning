import { LoginForm } from "@/components/login-form";

export default function LoginPage() {
  return (
    <main className="rpg-bg relative min-h-screen overflow-hidden px-4 py-10 sm:px-6">
      <div className="rpg-grid-overlay pointer-events-none absolute inset-0 opacity-40" />
      <div className="pointer-events-none absolute -left-24 -top-24 h-56 w-56 rounded-full bg-cyan-400/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-16 top-20 h-56 w-56 rounded-full bg-violet-500/20 blur-3xl" />

      <div className="relative mx-auto flex w-full max-w-3xl flex-col gap-6">
        <LoginForm />
      </div>
    </main>
  );
}
