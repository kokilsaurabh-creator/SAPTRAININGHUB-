import Link from "next/link";
import { STAFF, requirePage } from "@/lib/auth";
import { db, num } from "@/lib/db";
import { sweepExpired } from "@/lib/quiz";
import { traineeSummaries } from "@/lib/mentor";
import { fmtDateTime, fmtNum } from "@/lib/format";
import { Empty, PageHeader, Stat } from "@/components/ui";
import { ActionButton } from "@/components/forms";
import TraineeTable from "@/components/TraineeTable";
import MineToggle from "@/components/MineToggle";
import { unlockQuiz } from "./actions";

export const metadata = { title: "Overview" };

export default async function MentorPage({ searchParams }: { searchParams: Promise<{ mine?: string }> }) {
  const u = await requirePage(STAFF);
  await sweepExpired();
  const mine = (await searchParams).mine === "1";
  const sql = db();
  const [trainees, requests, toReview, [{ n: topicCount }]] = await Promise.all([
    traineeSummaries(mine ? u.id : null),
    sql`select qa.user_id, qa.quiz_id, qa.requested_at, u.name, u.code, u.mentor_id, q.title,
          (select count(*)::int from attempts a where a.user_id = qa.user_id and a.quiz_id = qa.quiz_id) as used
        from quiz_access qa join users u on u.id = qa.user_id and u.active join quizzes q on q.id = qa.quiz_id
        where qa.status = 'requested' order by qa.requested_at`,
    sql`select a.id, a.submitted_at, a.auto_points, a.max_points, u.name, u.code, u.mentor_id, q.title,
          (select count(*)::int from attempt_items i where i.attempt_id = a.id and ((i.snapshot->>'type') = 'written' or (i.snapshot->>'justify')::boolean)) as manual
        from attempts a join users u on u.id = a.user_id join quizzes q on q.id = a.quiz_id
        where a.status = 'submitted' order by a.submitted_at`,
    sql`select count(*)::int as n from topics where active`,
  ]);
  const reqs = requests.filter((r) => !mine || r.mentor_id === u.id);
  const reviews = toReview.filter((r) => !mine || r.mentor_id === u.id);
  const late = trainees.filter((t) => t.current?.late);

  return (
    <div>
      <PageHeader title={`Hello, ${u.name.split(" ")[0]}`} subtitle="What needs your attention today." actions={<MineToggle mine={mine} base="/mentor" />} />

      <div className="mb-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Active trainees" value={trainees.length} />
        <Stat label="Quiz requests" value={reqs.length} tone={reqs.length ? "amber" : "slate"} />
        <Stat label="Attempts to finalise" value={reviews.length} tone={reviews.length ? "indigo" : "slate"} />
        <Stat label="Running late" value={late.length} tone={late.length ? "rose" : "emerald"} />
      </div>

      <div className="mb-8 grid gap-6 xl:grid-cols-2">
        <section>
          <h2 className="mb-3">Quiz requests</h2>
          {reqs.length === 0 ? <Empty title="No pending requests" /> : (
            <div className="card overflow-x-auto">
              <table className="table">
                <thead><tr><th>Trainee</th><th>Quiz</th><th>Requested</th><th></th></tr></thead>
                <tbody>
                  {reqs.map((r) => (
                    <tr key={`${r.user_id}-${r.quiz_id}`}>
                      <td><Link href={`/mentor/trainees/${r.user_id}`} className="font-medium hover:text-indigo-600">{r.name}</Link><div className="font-mono text-xs text-slate-500">{r.code}</div></td>
                      <td>{r.title}{r.used > 0 && <div className="text-xs text-amber-600">Retake ({r.used} done)</div>}</td>
                      <td className="whitespace-nowrap text-xs">{fmtDateTime(r.requested_at)}</td>
                      <td className="text-right"><ActionButton action={unlockQuiz.bind(null, r.user_id, r.quiz_id)} className="btn-primary btn-sm" pendingText="Unlocking…">Unlock</ActionButton></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section>
          <h2 className="mb-3">Attempts to review and finalise</h2>
          {reviews.length === 0 ? <Empty title="Nothing to review" /> : (
            <div className="card overflow-x-auto">
              <table className="table">
                <thead><tr><th>Trainee</th><th>Quiz</th><th>Submitted</th><th>Auto</th><th></th></tr></thead>
                <tbody>
                  {reviews.map((r) => (
                    <tr key={r.id}>
                      <td><span className="font-medium">{r.name}</span><div className="font-mono text-xs text-slate-500">{r.code}</div></td>
                      <td>{r.title}{r.manual > 0 && <div className="text-xs text-indigo-600">{r.manual} to mark</div>}</td>
                      <td className="whitespace-nowrap text-xs">{fmtDateTime(r.submitted_at)}</td>
                      <td className="whitespace-nowrap">{fmtNum(num(r.auto_points))}/{fmtNum(num(r.max_points))}</td>
                      <td className="text-right"><Link href={`/mentor/review/${r.id}`} className="btn-primary btn-sm">Review</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <h2 className="mb-3">Trainees</h2>
      <TraineeTable rows={trainees} total={topicCount} />
    </div>
  );
}
