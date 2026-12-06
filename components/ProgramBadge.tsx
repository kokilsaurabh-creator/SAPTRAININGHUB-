import { fmtDate } from "@/lib/format";

const LABEL: Record<string, string> = { on_track: "On track", needs_support: "Needs support", on_hold: "On hold", extended: "Extended", completed: "Completed", exited: "Exited" };
const BADGE: Record<string, string> = { on_track: "badge-emerald", needs_support: "badge-amber", on_hold: "badge-slate", extended: "badge-sky", completed: "badge-indigo", exited: "badge-slate" };

export function ProgramStatusBadge({ status }: { status: string }) {
  return <span className={BADGE[status] ?? "badge-slate"}>{LABEL[status] ?? status}</span>;
}

export function DaysLeft({ daysLeft, late, status }: { daysLeft: number | null; late: boolean; status: string }) {
  if (status === "completed" || status === "exited") return <span className="text-slate-400">–</span>;
  if (status === "on_hold") return <span className="text-slate-500">Paused</span>;
  if (daysLeft === null) return <span className="text-slate-400">No plan</span>;
  if (late) return <span className="font-medium text-rose-600">{-daysLeft} day{daysLeft === -1 ? "" : "s"} over<span className="badge-rose ml-1.5">Late</span></span>;
  return <span className={daysLeft <= 7 ? "font-medium text-amber-600" : "text-slate-700"}>{daysLeft} day{daysLeft === 1 ? "" : "s"} left</span>;
}

export function ProgramDates({ start, planned, actual }: { start: string | null; planned: string | null; actual: string | null }) {
  return (
    <span className="whitespace-nowrap text-xs text-slate-500">
      {start ? fmtDate(start) : "Not set"} → {actual ? <>{fmtDate(actual)} <span className="text-slate-400">(actual)</span></> : planned ? fmtDate(planned) : "–"}
    </span>
  );
}
