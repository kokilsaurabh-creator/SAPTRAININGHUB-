import Link from "next/link";
import { notFound } from "next/navigation";
import { TRAINEE, requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { loadPath } from "@/lib/progress";
import { sweepExpired, traineeQuizzes } from "@/lib/quiz";
import { fmtDate } from "@/lib/format";
import { Empty, PageHeader, Progress, StatusBadge } from "@/components/ui";
import { ActionButton } from "@/components/forms";
import MaterialItem, { type Mat } from "./MaterialItem";
import QuizCard from "./QuizCard";
import { finishLearn, startTopic } from "../actions";

const GROUPS: [string, string][] = [["video", "Videos"], ["reading", "Reading"], ["quickref", "Quick references"], ["link", "Links"]];

export default async function TopicPage({ params }: { params: Promise<{ topicId: string }> }) {
  const u = await requirePage(TRAINEE);
  await sweepExpired();
  const id = decodeURIComponent((await params).topicId);
  const path = await loadPath(u.id);
  const t = path.find((x) => x.id === id);
  if (!t) notFound();
  const sql = db();
  const mats = (await sql`select m.id, m.type, m.title, m.url, m.minutes, (mp.material_id is not null) as done, mp.takeaway
    from materials m left join material_progress mp on mp.material_id = m.id and mp.user_id = ${u.id}
    where m.topic_id = ${id} and m.active order by m.seq, m.id`) as Mat[];
  const quizzes = t.state === "prove" || t.state === "done" ? await traineeQuizzes(u.id, id) : [];
  const started = t.state === "learn" || t.state === "prove" || t.state === "done";
  const videosLeft = t.videos - t.videosDone;

  return (
    <div>
      <PageHeader
        back={{ href: "/learn", label: "My path" }}
        title={t.title}
        subtitle={<span className="flex flex-wrap items-center gap-2"><span className="font-mono">{t.id}</span>{t.phase && <span>· {t.phase}</span>}<StatusBadge status={t.state} /></span>}
        actions={t.state === "not_started" ? <ActionButton action={startTopic.bind(null, t.id)} className="btn-primary" pendingText="Starting…">Start topic</ActionButton> : undefined}
      />

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <div className="card card-pad lg:col-span-2">
          <h3 className="mb-1.5">About this topic</h3>
          <p className="text-sm text-slate-600">{t.description || "No description yet."}</p>
          {t.mentor_note && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800"><b>Mentor note:</b> {t.mentor_note}</p>}
        </div>
        <div className="card card-pad text-sm">
          <h3 className="mb-2">Prerequisites</h3>
          {t.activePrereqs.length === 0 ? <p className="text-slate-500">None</p> : (
            <ul className="space-y-1">
              {t.activePrereqs.map((p) => (
                <li key={p.id} className="flex items-center gap-2">
                  <span className={p.done ? "text-emerald-600" : "text-slate-400"}>{p.done ? "✓" : "○"}</span>
                  <Link href={`/learn/${encodeURIComponent(p.id)}`} className="link">{p.id} {p.title}</Link>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 space-y-0.5 border-t border-slate-100 pt-3 text-xs text-slate-500">
            {t.started_at && <div>Started {fmtDate(t.started_at)}</div>}
            {t.learn_done_at && <div>Learn finished {fmtDate(t.learn_done_at)}</div>}
            {t.done_at && <div>Completed {fmtDate(t.done_at)}</div>}
            <div>Target: {t.learn_days ?? "–"} days Learn · {t.prove_days ?? "–"} days Prove</div>
          </div>
        </div>
      </div>

      {t.state === "locked" && (
        <div className="mb-6 rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm text-slate-600">
          This topic is locked. Complete {t.activePrereqs.filter((p) => !p.done).map((p) => `${p.id} ${p.title}`).join(", ")} first.
        </div>
      )}

      <section className="mb-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2>Learn</h2>
            <p className="muted">Watch, read, practise in the SAP tenant and write notes. Videos need a one-line takeaway.</p>
          </div>
          {t.state === "learn" && (
            videosLeft > 0
              ? <button className="btn-primary" disabled title="Mark all videos as done first">Finish Learn ({videosLeft} video{videosLeft === 1 ? "" : "s"} left)</button>
              : <ActionButton action={finishLearn.bind(null, t.id)} className="btn-success" pendingText="Saving…">Finish Learn →</ActionButton>
          )}
        </div>
        {started && <div className="mb-3 max-w-sm"><Progress value={t.countable ? (t.countableDone / t.countable) * 100 : 0} /></div>}
        {mats.length === 0 ? (
          <Empty title="No material yet">Your mentor will add videos and documents soon.</Empty>
        ) : (
          <div className="space-y-4">
            {GROUPS.map(([type, label]) => {
              const list = mats.filter((m) => m.type === type);
              if (!list.length) return null;
              return (
                <div key={type} className="card">
                  <div className="border-b border-slate-100 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500 sm:px-5">
                    {label} <span className="font-normal normal-case">· {list.filter((m) => m.done).length}/{list.filter((m) => m.url).length} done</span>
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {list.map((m) => <MaterialItem key={m.id} m={m} canMark={started} />)}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <h2>Prove</h2>
        {t.state === "prove" || t.state === "done" ? (
          <>
            <p className="mb-3 mt-1 rounded-lg border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-indigo-800">
              Present this topic in the next Wednesday or Friday slot. Your mentor marks the topic complete after your presentation.
            </p>
            {quizzes.length === 0 ? (
              <Empty title="No quizzes for this topic" />
            ) : (
              <ul className="card divide-y divide-slate-100">
                {quizzes.map((q) => <QuizCard key={q.id} q={q} canAct />)}
              </ul>
            )}
          </>
        ) : (
          <p className="muted mt-1">Quizzes open after you finish Learn.</p>
        )}
      </section>
    </div>
  );
}
