import Link from "next/link";
import type { TraineeSummary } from "@/lib/mentor";
import { Empty } from "./ui";
import { DaysLeft, ProgramDates, ProgramStatusBadge } from "./ProgramBadge";

export default function TraineeTable({ rows, total }: { rows: TraineeSummary[]; total: number }) {
  if (!rows.length) return <Empty title="No trainees">Add trainees under Admin → Users.</Empty>;
  return (
    <div className="card overflow-x-auto">
      <table className="table">
        <thead><tr><th>Trainee</th><th>Mentor</th><th>Done</th><th>Current topic</th><th>Segment</th><th>Days / target</th><th>Programme</th></tr></thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.id} className="hover:bg-slate-50">
              <td>
                <Link href={`/mentor/trainees/${t.id}`} className="font-medium text-slate-900 hover:text-indigo-600">{t.name}</Link>
                <div className="font-mono text-xs text-slate-500">{t.code}</div>
              </td>
              <td>{t.mentor_name ?? "–"}</td>
              <td>{t.topicsDone}/{total}</td>
              <td>
                {t.current ? <><span className="font-mono text-xs text-slate-500">{t.current.id}</span> {t.current.title}</> : <span className="text-slate-400">–</span>}
                {t.others > 0 && <div className="text-xs text-slate-400">+{t.others} more open</div>}
              </td>
              <td>{t.current ? <span className={t.current.segment === "learn" ? "badge-indigo" : "badge-amber"}>{t.current.segment === "learn" ? "Learn" : "Prove"}</span> : "–"}</td>
              <td className="whitespace-nowrap">
                {t.current ? (
                  <span className={t.current.late ? "font-medium text-rose-600" : ""}>
                    {t.current.days} / {t.current.target ?? "–"} days{t.current.late && <span className="badge-rose ml-2">Late</span>}
                  </span>
                ) : "–"}
              </td>
              <td>
                <div className="flex items-center gap-1.5 text-xs"><ProgramStatusBadge status={t.program.status} /><DaysLeft daysLeft={t.program.daysLeft} late={t.program.late} status={t.program.status} /></div>
                <div className="mt-1"><ProgramDates start={t.program.start} planned={t.program.planned} actual={t.program.actual} /></div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
