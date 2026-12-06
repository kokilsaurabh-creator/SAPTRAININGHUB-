import Link from "next/link";
import { notFound } from "next/navigation";
import { TRAINEE, requirePage } from "@/lib/auth";
import { db, num } from "@/lib/db";
import { publicQuestion, sweepExpired, type Snapshot } from "@/lib/quiz";
import { fmtDateTime, fmtNum, pct } from "@/lib/format";
import { Icon } from "@/components/icons";
import QuizRunner, { type RunnerItem } from "./QuizRunner";

export const metadata = { title: "Quiz" };

export default async function QuizPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const u = await requirePage(TRAINEE);
  await sweepExpired();
  const { attemptId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(attemptId)) notFound();
  const sql = db();
  const [a] = await sql`select a.id, a.status, a.deadline_at, a.started_at, a.submitted_at, a.total_points, a.max_points, a.feedback,
      q.title, q.topic_id, now() as server_now
    from attempts a join quizzes q on q.id = a.quiz_id where a.id = ${attemptId} and a.user_id = ${u.id}`;
  if (!a) notFound();

  if (a.status !== "in_progress") {
    return (
      <div className="mx-auto max-w-lg">
        <div className="card p-8 text-center">
          <div className={`mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full text-xl ${a.status === "graded" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
            <Icon name={a.status === "graded" ? "check" : "hourglass"} className="h-6 w-6" />
          </div>
          <h1 className="text-xl">{a.title}</h1>
          <p className="muted mt-1">Submitted {fmtDateTime(a.submitted_at)}</p>
          {a.status === "graded" ? (
            <>
              <div className="mt-6 text-4xl font-semibold text-slate-900">{fmtNum(num(a.total_points))} <span className="text-xl text-slate-400">/ {fmtNum(num(a.max_points))}</span></div>
              <div className="mt-1 text-lg font-medium text-indigo-600">{pct(num(a.total_points), num(a.max_points))}</div>
              {a.feedback && <div className="mt-6 rounded-lg bg-slate-50 p-4 text-left text-sm text-slate-700"><div className="mb-1 text-xs font-medium uppercase text-slate-400">Mentor feedback</div>{a.feedback}</div>}
            </>
          ) : (
            <p className="mt-6 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">Submitted – your mentor will share the result.</p>
          )}
          <div className="mt-6 flex justify-center gap-2">
            <Link href={`/learn/${encodeURIComponent(a.topic_id)}`} className="btn-secondary">Back to topic</Link>
            <Link href="/results" className="btn-primary">My results</Link>
          </div>
        </div>
      </div>
    );
  }

  const rows = await sql`select position, snapshot, selected, written, justify_text from attempt_items where attempt_id = ${attemptId} order by position`;
  // Build the trainee payload from an explicit field list – never spread the snapshot.
  const items: RunnerItem[] = rows.map((r) => ({
    position: r.position as number,
    q: publicQuestion(r.snapshot as Snapshot),
    selected: (r.selected as string[]) ?? [],
    written: (r.written as string | null) ?? "",
    justify: (r.justify_text as string | null) ?? "",
  }));

  return (
    <QuizRunner
      attemptId={a.id}
      title={a.title}
      items={items}
      deadline={a.deadline_at ? new Date(a.deadline_at).toISOString() : null}
      serverNow={new Date(a.server_now).toISOString()}
    />
  );
}
