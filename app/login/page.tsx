import { redirect } from "next/navigation";
import { getCurrentUser, homeFor } from "@/lib/auth";
import LoginForm from "./LoginForm";
import { Logo } from "@/components/Logo";
import { Icon } from "@/components/icons";

export const metadata = { title: "Sign in" };

const STEPS = [
  { icon: "play", title: "Learn", text: "Videos, source documents and quick references for every topic." },
  { icon: "laptop", title: "Practise", text: "Hands-on work in the SAP S/4HANA Cloud tenant." },
  { icon: "quiz", title: "Prove", text: "Quizzes drawn fresh for you from a reviewed question bank." },
  { icon: "present", title: "Present", text: "Present the topic to a senior who plays the client." },
];

export default async function LoginPage() {
  const u = await getCurrentUser().catch(() => null);
  if (u) redirect(u.must_change_password ? "/account" : homeFor(u));
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-ink-950 px-12 py-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-20 h-[28rem] w-[28rem] rounded-full bg-indigo-500/10 blur-3xl" />
        <Logo size="lg" />
        <div className="relative my-auto max-w-lg py-12">
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-sky-400">Consultant Training Programme</p>
          <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight text-white">
            Become an <span className="text-sky-400">SAP S/4HANA</span> consultant, one topic at a time.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-300">
            A structured path through SAP S/4HANA Cloud Public Edition – Materials Management and Sales &amp; Distribution – at your own pace, with mentors beside you.
          </p>
          <ol className="mt-10 grid grid-cols-2 gap-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/15 text-sky-300"><Icon name={s.icon} className="h-4 w-4" /></span>
                  <span className="text-xs text-slate-500">Step {i + 1}</span>
                </div>
                <div className="mt-3 font-medium text-white">{s.title}</div>
                <div className="mt-1 text-sm leading-snug text-slate-400">{s.text}</div>
              </li>
            ))}
          </ol>
        </div>
        <p className="relative text-xs text-slate-500">© {new Date().getFullYear()} Expound Technivo Pvt Ltd. For internal training use.</p>
      </section>

      <section className="flex items-center justify-center bg-slate-50 px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-10 lg:hidden"><Logo dark /></div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Sign in</h2>
          <p className="mt-1.5 text-sm text-slate-500">Use the user code and password shared by your mentor.</p>
          <div className="mt-8"><LoginForm /></div>
          <p className="mt-8 border-t border-slate-200 pt-6 text-xs leading-relaxed text-slate-500">
            First time here? Sign in with your temporary password – you will be asked to set your own. Forgot your password? Ask your mentor to reset it.
          </p>
        </div>
      </section>
    </main>
  );
}
