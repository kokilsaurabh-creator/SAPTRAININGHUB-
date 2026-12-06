import Link from "next/link";
import { notFound } from "next/navigation";
import { STAFF, requirePage } from "@/lib/auth";
import { db, num } from "@/lib/db";
import { loadPath } from "@/lib/progress";
import { sweepExpired } from "@/lib/quiz";
import { daysSince, fmtDate, fmtDateTime, fmtNum, pct } from "@/lib/format";
import { Empty, PageHeader, StatusBadge } from "@/components/ui";
import { ActionButton, ConfirmAction } from "@/components/forms";
import { markTopicDone, moveToProve, reopenTopic, unlockQuiz } from "../../actions";
import MarkDone from "./MarkDone";
import { setProgramStatus } from "../../actions";
import { PROGRAM_LABEL, PROGRAM_STATUSES, programRow } from "@/lib/program";
import { DaysLeft, ProgramStatusBadge } from "@/components/ProgramBadge";
import { ActionForm, SubmitButton } from "@/components/forms";

export default async function TraineeDetail({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePage(STAFF);
  await sweepExpired();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const sql = db();
  const [t] = await sql`select u.id, u.role, u.code, u.name, u.email, u.joined_on, u.active, m.name as mentor_name,
      to_char(u.program_start_date, 'YYYY-MM-DD') as p_start, to_char(u.planned_end_date, 'YYYY-MM-DD') as p_planned,
      to_char(u.actual_end_date, 'YYYY-MM-DD') as p_actual, u.status as p_status, u.status_note as p_note,
      (u.planned_end_date - (now() at time zone 'Asia/Kolkata')::date)::int as p_days_left
    from users u left join users m on m.id = u.mentor_id where u.id = ${id} and u.role in ('trainee', 'mentor')`;
  if (!t) notFound();
  // Mentors learning in the hub: only admins see and act on their progress; no programme dates.
  const isMentor = t.role === "mentor";
  if (isMentor && (me.role !== "admin" || t.id === me.id)) notFound();
  const prog = programRow(t);
  const history = await sql`select h.changed_at, h.old_status, h.new_status, h.paused_days, h.note, b.name as by_name
    from user_status_history h left join users b on b.id = h.changed_by where h.user_id = ${id} order by h.changed_at desc limit 20`;
  const [path, quizzes, attempts, videos] = await Promise.all([
    loadPath(id),
    sql`select q.id, q.title, q.topic_id, q.active, qa.status as access, coalesce(qa.attempts_allowed, 0) as allowed, qa.requested_at,
          (select count(*)::int from attempts a where a.user_id = ${id} and a.quiz_id = q.id) as used,
          (select count(*)::int from attempts a where a.user_id = ${id} and a.quiz_id = q.id and a.status = 'in_progress') as open
        from quizzes q join topics tp on tp.id = q.topic_id
        left join quiz_access qa on qa.quiz_id = q.id and qa.user_id = ${id}
        left join topic_status s on s.topic_id = q.topic_id and s.user_id = ${id}
        where (q.active and s.status in ('prove','done')) or qa.user_id is not null
        order by tp.seq, q.seq`,
    sql`select a.id, a.status, a.started_at, a.submitted_at, a.total_points, a.auto_points, a.max_points, q.title,
          (a.status = 'graded' and a.id = (select g.id from attempts g where g.user_id = a.user_id and g.quiz_id = a.quiz_id and g.status = 'graded'
            order by g.submitted_at desc nulls last, g.started_at desc limit 1)) as counts
        from attempts a join quizzes q on q.id = a.quiz_id join topics t on t.id = q.topic_id where a.user_id = ${id} order by t.seq, q.seq, a.started_at desc`,
    sql`select m.topic_id, m.title, mp.done_at, mp.takeaway from material_progress mp join materials m on m.id = mp.material_id
        where mp.user_id = ${id} and m.type = 'video' order by mp.done_at desc`,
  ]);

  return (
    <div>
      <PageHeader
        back={isMentor ? { href: "/mentor#mentors", label: "Overview" } : { href: "/mentor/trainees", label: "Trainees" }}
        title={t.name}
        subtitle={isMentor ? <>{t.code} · Mentor learning in the hub · approvals by admins</> : <>{t.code} · Mentor: {t.mentor_name ?? "–"} · Joined {fmtDate(t.joined_on)}{!t.active && " · Inactive"}</>}
      />

      {!isMentor && <section className="mb-8 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="card card-pad">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2>Programme</h2>
            <ProgramStatusBadge status={prog.status} />
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div><dt className="text-xs text-slate-500">Start</dt><dd className="font-medium">{fmtDate(prog.start)}</dd></div>
            <div><dt className="text-xs text-slate-500">Planned end</dt><dd className="font-medium">{fmtDate(prog.planned)}</dd></div>
            <div><dt className="text-xs text-slate-500">Actual end</dt><dd className="font-medium">{fmtDate(prog.actual)}</dd></div>
            <div><dt className="text-xs text-slate-500">Days left</dt><dd className="font-medium"><DaysLeft daysLeft={prog.daysLeft} late={prog.late} status={prog.status} /></dd></div>
          </dl>
          {prog.note && <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">{prog.note}</p>}
          {!prog.start && <p className="mt-3 text-xs text-amber-600">No programme start set – add it under Admin → Users.</p>}
          <ActionForm action={setProgramStatus.bind(null, id)} className="mt-4 border-t border-slate-100 pt-4">
            <div className="grid gap-3 sm:grid-cols-[180px_1fr_auto] sm:items-end">
              <div>
                <label className="label">Status</label>
                <select name="status" className="input" defaultValue={prog.status}>
                  {PROGRAM_STATUSES.map((s) => <option key={s} value={s}>{PROGRAM_LABEL[s]}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Note</label>
                <input name="status_note" className="input" defaultValue={prog.note ?? ""} placeholder="e.g. On leave till 20 Dec" />
              </div>
              <SubmitButton>Save</SubmitButton>
            </div>
            <p className="mt-2 text-xs text-slate-500">Resuming from On hold adds the paused days to the planned end. Completed is set automatically when the last required topic is marked done.</p>
          </ActionForm>
        </div>
        <div className="card card-pad">
          <h3 className="mb-3">Status history</h3>
          {history.length === 0 ? <p className="muted">No changes yet.</p> : (
            <ul className="space-y-2.5 text-sm">
              {history.map((h, i) => (
                <li key={i} className="border-l-2 border-slate-200 pl-3">
                  <div className="text-slate-800">{h.old_status ? PROGRAM_LABEL[h.old_status] : "–"} → <b>{PROGRAM_LABEL[h.new_status]}</b>
                    {h.paused_days > 0 && <span className="ml-1.5 text-xs text-sky-700">+{h.paused_days} days to plan</span>}</div>
                  <div className="text-xs text-slate-500">{fmtDateTime(h.changed_at)} · {h.by_name ?? "System"}{h.note ? ` · ${h.note}` : ""}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>}

      <section className="mb-8">
        <h2 className="mb-3">Topics</h2>
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Topic</th><th>Status</th><th>Progress</th><th>Days / target</th><th>Dates</th><th></th></tr></thead>
            <tbody>
              {path.map((p) => {
                const seg = p.state === "learn" ? { d: daysSince(p.started_at), tgt: p.learn_days } : p.state === "prove" ? { d: daysSince(p.learn_done_at ?? p.started_at), tgt: p.prove_days } : null;
                const late = seg && seg.tgt != null && seg.d > seg.tgt;
                return (
                  <tr key={p.id}>
                    <td><span className="font-mono text-xs text-slate-500">{p.id}</span> {p.title}{p.mentor_note && <div className="mt-1 text-xs text-slate-500">Note: {p.mentor_note}</div>}</td>
                    <td><StatusBadge status={p.state} /></td>
                    <td className="whitespace-nowrap text-xs">{p.countableDone}/{p.countable} items · {p.videosDone}/{p.videos} videos</td>
                    <td className="whitespace-nowrap">{seg ? <span className={late ? "font-medium text-rose-600" : ""}>{seg.d} / {seg.tgt ?? "–"}{late && <span className="badge-rose ml-2">Late</span>}</span> : "–"}</td>
                    <td className="whitespace-nowrap text-xs text-slate-500">
                      {p.started_at && <div>Started {fmtDate(p.started_at)}</div>}
                      {p.learn_done_at && <div>Learn done {fmtDate(p.learn_done_at)}</div>}
                      {p.done_at && <div>Done {fmtDate(p.done_at)}</div>}
                    </td>
                    <td>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {p.state === "learn" && (
                          <ConfirmAction action={moveToProve.bind(null, id, p.id)} label="Move to Prove" title={`Move ${p.title} to Prove?`} body="The trainee can then request quizzes, even if not all videos are marked done." confirmLabel="Move to Prove" />
                        )}
                        {(p.state === "learn" || p.state === "prove") && <MarkDone action={markTopicDone.bind(null, id, p.id)} topic={p.title} />}
                        {p.state === "done" && (
                          <ConfirmAction action={reopenTopic.bind(null, id, p.id)} label="Reopen" className="btn-ghost btn-sm" title={`Reopen ${p.title}?`} body="The topic goes back to Prove. Dependent topics already started are not affected." confirmLabel="Reopen" />
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="mb-3">Quiz access</h2>
        {quizzes.length === 0 ? <Empty title="No quizzes yet">Quizzes appear once a topic reaches Prove.</Empty> : (
          <div className="card overflow-x-auto">
            <table className="table">
              <thead><tr><th>Quiz</th><th>Access</th><th>Attempts used / allowed</th><th></th></tr></thead>
              <tbody>
                {quizzes.map((q) => {
                  const canStart = q.allowed > q.used;
                  return (
                    <tr key={q.id}>
                      <td>{q.title}<div className="font-mono text-xs text-slate-500">{q.id}</div></td>
                      <td>
                        {q.open > 0 ? <span className="badge-indigo">In progress</span>
                          : canStart ? <span className="badge-sky">Unlocked – not started</span>
                          : q.access === "requested" ? <span className="badge-amber">Requested {fmtDate(q.requested_at)}</span>
                          : q.used > 0 ? <span className="badge-slate">Used</span>
                          : <span className="badge-slate">Not requested</span>}
                      </td>
                      <td>{q.used} / {q.allowed}</td>
                      <td className="text-right">
                        {!canStart && q.open === 0 && (
                          <ActionButton action={unlockQuiz.bind(null, id, q.id)} className={q.access === "requested" ? "btn-primary btn-sm" : "btn-secondary btn-sm"} pendingText="Unlocking…">
                            {q.used > 0 ? "Grant retake" : "Unlock"}
                          </ActionButton>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mb-8">
        <h2 className="mb-1">Attempts</h2>
        <p className="muted mb-3">All attempts are kept. For each quiz the latest graded attempt is the one that counts.</p>
        {attempts.length === 0 ? <Empty title="No attempts yet" /> : (
          <div className="card overflow-x-auto">
            <table className="table">
              <thead><tr><th>Quiz</th><th>Started</th><th>Submitted</th><th>Status</th><th>Score</th><th></th></tr></thead>
              <tbody>
                {attempts.map((a) => (
                  <tr key={a.id}>
                    <td>{a.title}</td>
                    <td className="whitespace-nowrap text-xs">{fmtDateTime(a.started_at)}</td>
                    <td className="whitespace-nowrap text-xs">{fmtDateTime(a.submitted_at)}</td>
                    <td><StatusBadge status={a.status} />{a.counts && <span className="badge-indigo ml-1.5">Counts</span>}</td>
                    <td className="whitespace-nowrap">
                      {a.status === "graded" ? `${fmtNum(num(a.total_points))}/${fmtNum(num(a.max_points))} (${pct(num(a.total_points), num(a.max_points))})`
                        : a.status === "submitted" ? <span className="text-slate-500">Auto {fmtNum(num(a.auto_points))}/{fmtNum(num(a.max_points))}</span> : "–"}
                    </td>
                    <td className="text-right">{a.status !== "in_progress" && <Link href={`/mentor/review/${a.id}`} className="btn-secondary btn-sm">{a.status === "graded" ? "View" : "Review"}</Link>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3">Videos watched ({videos.length})</h2>
        {videos.length === 0 ? <Empty title="No videos marked done yet" /> : (
          <div className="card divide-y divide-slate-100">
            {videos.map((v, i) => (
              <div key={i} className="px-5 py-3 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-medium text-slate-900"><span className="font-mono text-xs text-slate-500">{v.topic_id}</span> {v.title}</span>
                  <span className="text-xs text-slate-400">{fmtDateTime(v.done_at)}</span>
                </div>
                {v.takeaway && <p className="mt-1 text-slate-600">“{v.takeaway}”</p>}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
