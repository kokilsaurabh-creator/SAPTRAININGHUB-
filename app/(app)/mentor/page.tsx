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
import { Icon } from "@/components/icons";

export const metadata = { title: "Overview" };

export default async function MentorPage({ searchParams }: { searchParams: Promise<{ mine?: string }> }) {
  const u = await requirePage(STAFF);
  await sweepExpired();
  const mine = (await searchParams).mine === "1";
  const sql = db();
  const [trainees, requests, toReview, [{ n: topicCount }]] = await Promise.all([
    traineeSummaries(mine ? u.id : null),
    sql`select qa.user_id, qa.quiz_id, qa.requested_at, u.name, u.code, u.mentor_id, u.role, q.title,
          (select count(*)::int from attempts a where a.user_id = qa.user_id and a.quiz_id = qa.quiz_id) as used
        from quiz_access qa join users u on u.id = qa.user_id and u.active join quizzes q on q.id = qa.quiz_id
        where qa.status = 'requested' order by qa.requested_at`,
    sql`select a.id, a.user_id, a.learner_role, a.submitted_at, a.auto_points, a.max_points, u.name, u.code, u.mentor_id, q.title,
          (select count(*)::int from attempt_items i where i.attempt_id = a.id and ((i.snapshot->>'type') = 'written' or (i.snapshot->>'justify')::boolean)) as manual
        from attempts a join users u on u.id = a.user_id join quizzes q on q.id = a.quiz_id
        where a.status = 'submitted' order by a.submitted_at`,
    sql`select count(*)::int as n from topics where active`,
  ]);
  const [setup] = u.role === "admin" ? await sql`select
      (select count(*)::int from materials m join topics t on t.id = m.topic_id and t.active where m.active and m.url is null) as no_link,
      (select count(*)::int from materials m join topics t on t.id = m.topic_id and t.active where m.active) as mats,
      (select count(*)::int from questions where status = 'active') as questions,
      (select count(*)::int from users where role = 'trainee' and active) as trainees,
      (select count(*)::int from users where role in ('mentor','admin') and active) as staff` : [null];
  const checklist = setup ? [
    { done: setup.no_link === 0, title: "Add SharePoint links to learning material", text: setup.no_link ? `${setup.no_link} of ${setup.mats} items still show “Coming soon”.` : "All material has a link.", href: "/admin/content", cta: "Open content" },
    { done: setup.questions > 0, title: "Import the question bank", text: setup.questions ? `${setup.questions} active questions loaded.` : "Upload SCM_Question_Bank.xlsx to make quizzes available.", href: "/admin/import", cta: "Import questions" },
    { done: setup.staff > 1, title: "Add mentors", text: setup.staff > 1 ? `${setup.staff} staff accounts.` : "Add the seniors who review quizzes and take presentations.", href: "/admin/users", cta: "Add users" },
    { done: setup.trainees > 0, title: "Add trainees", text: setup.trainees ? `${setup.trainees} active trainees.` : "Create a login for each trainee and share the temporary password.", href: "/admin/users", cta: "Add users" },
  ] : [];
  const pendingSetup = checklist.filter((c) => !c.done).length;
  const reqs = requests.filter((r) => r.role === "trainee" && (!mine || r.mentor_id === u.id));
  const reviews = toReview.filter((r) => r.learner_role === "trainee" && (!mine || r.mentor_id === u.id));
  // Mentors learning in the hub: only admins approve, never the mentor themselves.
  const isAdmin = u.role === "admin";
  const mReqs = isAdmin ? requests.filter((r) => r.role === "mentor" && r.user_id !== u.id) : [];
  const mReviews = isAdmin ? toReview.filter((r) => r.learner_role === "mentor" && r.user_id !== u.id) : [];
  const mentorLearners = isAdmin ? await sql`select u.id, u.name, u.code,
      (select count(*)::int from topic_status s join topics t on t.id = s.topic_id and t.active where s.user_id = u.id and s.status = 'done') as done,
      (select t.title from topic_status s join topics t on t.id = s.topic_id where s.user_id = u.id and s.status in ('learn','prove') order by s.started_at desc limit 1) as current,
      (select count(*)::int from attempts a where a.user_id = u.id and a.status = 'graded') as graded
    from users u where u.role = 'mentor' and u.active
      and exists (select 1 from topic_status s where s.user_id = u.id)
    order by u.name` : [];

  const requestTable = (rows: typeof requests, who: string) => (
    <div className="card overflow-x-auto">
      <table className="table">
        <thead><tr><th>{who}</th><th>Quiz</th><th>Requested</th><th></th></tr></thead>
        <tbody>
          {rows.map((r) => (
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
  );
  const reviewTable = (rows: typeof toReview, who: string) => (
    <div className="card overflow-x-auto">
      <table className="table">
        <thead><tr><th>{who}</th><th>Quiz</th><th>Submitted</th><th>Auto</th><th></th></tr></thead>
        <tbody>
          {rows.map((r) => (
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
  );
  const late = trainees.filter((t) => t.current?.late || t.program.late);

  return (
    <div>
      <PageHeader title={`Hello, ${u.name.split(" ")[0]}`} subtitle="What needs your attention today." actions={<MineToggle mine={mine} base="/mentor" />} />

      {pendingSetup > 0 && (
        <section className="card mb-8 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-5 py-4">
            <div>
              <h2>Get the hub ready</h2>
              <p className="muted">{checklist.length - pendingSetup} of {checklist.length} done. This card disappears once everything is set up.</p>
            </div>
            <div className="w-40"><div className="h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-emerald-500" style={{ width: `${((checklist.length - pendingSetup) / checklist.length) * 100}%` }} /></div></div>
          </div>
          <ul className="divide-y divide-slate-100">
            {checklist.map((c) => (
              <li key={c.title} className="flex flex-wrap items-center gap-4 px-5 py-3.5">
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${c.done ? "bg-emerald-100 text-emerald-700" : "border-2 border-slate-200 text-transparent"}`}><Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.5} /></span>
                <div className="min-w-0 flex-1">
                  <div className={`text-sm font-medium ${c.done ? "text-slate-500 line-through decoration-slate-300" : "text-slate-900"}`}>{c.title}</div>
                  <div className="text-xs text-slate-500">{c.text}</div>
                </div>
                {!c.done && <Link href={c.href} className="btn-secondary btn-sm">{c.cta}</Link>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mb-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Active trainees" value={trainees.length} />
        <Stat label="Quiz requests" value={reqs.length} tone={reqs.length ? "amber" : "slate"} />
        <Stat label="Attempts to finalise" value={reviews.length} tone={reviews.length ? "indigo" : "slate"} />
        <Stat label="Running late" value={late.length} tone={late.length ? "rose" : "emerald"} />
      </div>

      <div className="mb-8 grid gap-6 xl:grid-cols-2">
        <section>
          <h2 className="mb-3">Quiz requests</h2>
          {reqs.length === 0 ? <Empty title="No pending requests" /> : requestTable(reqs, "Trainee")}
        </section>
        <section>
          <h2 className="mb-3">Attempts to review and finalise</h2>
          {reviews.length === 0 ? <Empty title="Nothing to review" /> : reviewTable(reviews, "Trainee")}
        </section>
      </div>

      <h2 className="mb-3">Trainees</h2>
      <TraineeTable rows={trainees} total={topicCount} />

      {isAdmin && (mReqs.length > 0 || mReviews.length > 0 || mentorLearners.length > 0) && (
        <section id="mentors" className="mt-10">
          <h2>Mentors</h2>
          <p className="muted mb-4">Mentors learning in the hub. Only admins unlock their quizzes, mark their topics and finalise their attempts. Kept out of trainee lists and late flags.</p>
          <div className="mb-6 grid gap-6 xl:grid-cols-2">
            <div>
              <h3 className="mb-3">Mentor quiz requests</h3>
              {mReqs.length === 0 ? <Empty title="No pending requests" /> : requestTable(mReqs, "Mentor")}
            </div>
            <div>
              <h3 className="mb-3">Mentor attempts to finalise</h3>
              {mReviews.length === 0 ? <Empty title="Nothing to review" /> : reviewTable(mReviews, "Mentor")}
            </div>
          </div>
          {mentorLearners.length > 0 && (
            <div className="card overflow-x-auto">
              <table className="table">
                <thead><tr><th>Mentor</th><th>Current topic</th><th>Topics done</th><th>Quizzes graded</th></tr></thead>
                <tbody>
                  {mentorLearners.map((m) => (
                    <tr key={m.id}>
                      <td><Link href={`/mentor/trainees/${m.id}`} className="font-medium hover:text-indigo-600">{m.name}</Link><div className="font-mono text-xs text-slate-500">{m.code}</div></td>
                      <td>{m.current ?? "–"}</td>
                      <td>{m.done}/{topicCount}</td>
                      <td>{m.graded}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
