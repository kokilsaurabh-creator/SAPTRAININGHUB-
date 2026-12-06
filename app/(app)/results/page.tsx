import Link from "next/link";
import { TRAINEE, requirePage } from "@/lib/auth";
import { db, num } from "@/lib/db";
import { sweepExpired } from "@/lib/quiz";
import { fmtDateTime, fmtNum, pct } from "@/lib/format";
import { Empty, PageHeader } from "@/components/ui";

export const metadata = { title: "Results" };

export default async function ResultsPage() {
  const u = await requirePage(TRAINEE);
  await sweepExpired();
  // Only total, max and feedback for graded attempts – never per-item marks.
  const rows = await db()`select a.id, a.status, a.started_at, a.submitted_at, a.feedback,
      case when a.status = 'graded' then a.total_points end as total_points,
      case when a.status = 'graded' then a.max_points end as max_points,
      q.title, q.topic_id,
      (a.status = 'graded' and a.id = (select g.id from attempts g where g.user_id = a.user_id and g.quiz_id = a.quiz_id and g.status = 'graded'
        order by g.submitted_at desc nulls last, g.started_at desc limit 1)) as counts
    from attempts a join quizzes q on q.id = a.quiz_id where a.user_id = ${u.id} order by a.started_at desc`;
  return (
    <div>
      <PageHeader title="My results" subtitle="Scores appear after your mentor reviews each attempt. If you retake a quiz, your latest graded attempt counts." />
      {rows.length === 0 ? (
        <Empty title="No quiz attempts yet">Finish Learn for a topic, then request its quizzes.</Empty>
      ) : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Quiz</th><th>Date</th><th>Status</th><th>Score</th><th>Feedback</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><span className="font-medium text-slate-900">{r.title}</span><div className="font-mono text-xs text-slate-500">{r.topic_id}</div></td>
                  <td className="whitespace-nowrap text-xs">{fmtDateTime(r.submitted_at ?? r.started_at)}</td>
                  <td>
                    {r.status === "in_progress" ? <Link href={`/quiz/${r.id}`} className="badge-indigo">In progress – resume</Link>
                      : r.status === "submitted" ? <span className="badge-amber">Waiting for mentor</span>
                      : <span className="badge-emerald">Graded</span>}
                    {r.counts && <span className="badge-indigo ml-1.5">Counts</span>}
                  </td>
                  <td className="whitespace-nowrap">
                    {r.status === "graded" ? <><b>{fmtNum(num(r.total_points))}</b> / {fmtNum(num(r.max_points))} <span className="text-slate-500">({pct(num(r.total_points), num(r.max_points))})</span></> : <span className="text-slate-400">–</span>}
                  </td>
                  <td className="max-w-sm text-sm text-slate-600">{r.status === "graded" ? r.feedback || "–" : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
