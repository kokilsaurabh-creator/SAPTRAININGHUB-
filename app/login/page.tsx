import { redirect } from "next/navigation";
import { getCurrentUser, homeFor } from "@/lib/auth";
import LoginForm from "./LoginForm";
import { Logo } from "@/components/Logo";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  const u = await getCurrentUser().catch(() => null);
  if (u) redirect(u.must_change_password ? "/account" : homeFor(u));
  return (
    <main className="flex min-h-screen items-center justify-center bg-ink-950 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center"><Logo dark={false} /></div>
        <div className="card card-pad">
          <h1 className="text-xl">Sign in</h1>
          <p className="muted mb-5 mt-1">Use the user code and password from your mentor.</p>
          <LoginForm />
        </div>
        <p className="mt-6 text-center text-xs text-slate-400">Forgot your password? Ask your mentor or the admin to reset it.</p>
      </div>
    </main>
  );
}
