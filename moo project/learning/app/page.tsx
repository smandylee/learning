import { RoleSwitcher } from "@/components/role-switcher";

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-blue-50 px-4 py-10 sm:px-6">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <RoleSwitcher />
      </div>
    </main>
  );
}
