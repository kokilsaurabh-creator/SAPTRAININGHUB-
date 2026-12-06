import Link from "next/link";
import { notFound } from "next/navigation";
import { STAFF, requirePage } from "@/lib/auth";
import { db, num, numOrNull } from "@/lib/db";
import { choicePoints, sweepExpired, type Snapshot } from "@/lib/quiz";
import { fmtDateTime } from "@/lib/format";
import { PageHeader, StatusBadge } from "@/components/ui";
import ReviewForm, { type ReviewItem } from "./ReviewForm";
import { saveReview } from "../../actions";

export const metadata = { title: "Review attempt" };

export default async function ReviewPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const me = await requirePage(STAFF);
  await sweepExpired();
  const { attemptId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(attemptId)) notFound();
  const sql = db();
  const [a] = await sql`select a.*, u.name, u.code, q.title, r.name as reviewer from attempts a join users u on u.id = a.user_id
    join quizzes q on q.id = a.quiz_id left join users r on r.id = a.reviewed_by where a.id = ${attemptId}`;
  if (!a) notFound();
  // A mentor's own attempts are reviewed by admins only, never by the mentor or another mentor.
  if (a.learner_role === "mentor" && (me.role !== "admin" || a.user_id === me.id)) notFound();
  if (a.status === "in_progress") {
    return (
      <div>
        <PageHeader back={{ href: `/mentor/trainees/${a.user_id}`, label: a.name }} title={a.title} subtitle="In progress" />
        <p className="muted">The trainee has not submitted yet.</p>
      </div>
    );
  }
  const rows = await sql`select * from attempt_items where attempt_id = ${attemptId} order by position`;
  const items: ReviewItem[] = rows.map((r) => {
    const s = r.snapshot as Snapshot;
    return {
      position: r.position, type: s.type, level: s.level, text: s.text, options: s.options, correct: s.correct,
      selected: r.selected ?? [], written: r.written, justify: s.justify, justifyText: r.justify_text,
      points: num(s.points), justifyPoints: num(s.justify_points), choiceMax: choicePoints(s),
      auto: numOrNull(r.auto_points), manual: numOrNull(r.manual_points), justAwarded: numOrNull(r.justify_awarded),
      modelAnswer: s.model_answer, scoringGuide: s.scoring_guide,
    };
  });

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        back={{ href: `/mentor/trainees/${a.user_id}`, label: a.name }}
        title={a.title}
        subtitle={<span className="flex flex-wrap items-center gap-2">{a.name} ({a.code}) · Submitted {fmtDateTime(a.submitted_at)} <StatusBadge status={a.status} />
          {a.status === "graded" && <span>· Finalised by {a.reviewer ?? "–"} on {fmtDateTime(a.reviewed_at)}</span>}</span>}
        actions={<Link href="/mentor" className="btn-secondary">Overview</Link>}
      />
      <ReviewForm items={items} feedback={a.feedback} graded={a.status === "graded"} max={num(a.max_points)} action={saveReview.bind(null, attemptId)} />
    </div>
  );
}
