import Link from "next/link";

export function PageHeader({ title, subtitle, back, actions }: { title: string; subtitle?: React.ReactNode; back?: { href: string; label: string }; actions?: React.ReactNode }) {
  return (
    <div className="mb-6">
      {back && <Link href={back.href} className="mb-2 inline-block text-sm text-slate-500 hover:text-slate-800">← {back.label}</Link>}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1>{title}</h1>
          {subtitle && <div className="muted mt-1">{subtitle}</div>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M4 7h16M4 12h16M4 17h10" /></svg>
      </div>
      <div className="font-medium text-slate-700">{title}</div>
      {children && <div className="muted mt-1">{children}</div>}
    </div>
  );
}

export function Stat({ label, value, tone = "slate", hint }: { label: string; value: React.ReactNode; tone?: "slate" | "indigo" | "amber" | "rose" | "emerald"; hint?: string }) {
  const tones: Record<string, string> = {
    slate: "text-slate-900",
    indigo: "text-indigo-600",
    amber: "text-amber-600",
    rose: "text-rose-600",
    emerald: "text-emerald-600",
  };
  return (
    <div className="card card-pad">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-semibold ${tones[tone]}`}>{value}</div>
      {hint && <div className="mt-0.5 text-xs text-slate-400">{hint}</div>}
    </div>
  );
}

export function Progress({ value, tone = "indigo" }: { value: number; tone?: "indigo" | "emerald" }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
      <div className={`h-full rounded-full ${tone === "emerald" ? "bg-emerald-500" : "bg-indigo-500"}`} style={{ width: `${v}%` }} />
    </div>
  );
}

const STATUS: Record<string, [string, string]> = {
  locked: ["Locked", "badge-slate"],
  not_started: ["Not started", "badge-sky"],
  learn: ["Learn", "badge-indigo"],
  prove: ["Prove", "badge-amber"],
  done: ["Done", "badge-emerald"],
  in_progress: ["In progress", "badge-indigo"],
  submitted: ["Submitted", "badge-amber"],
  graded: ["Graded", "badge-emerald"],
  requested: ["Requested", "badge-amber"],
  unlocked: ["Unlocked", "badge-indigo"],
};

export function StatusBadge({ status }: { status: string }) {
  const [label, cls] = STATUS[status] ?? [status, "badge-slate"];
  return <span className={cls}>{label}</span>;
}
