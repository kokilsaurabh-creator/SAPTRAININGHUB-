import Link from "next/link";
import { notFound } from "next/navigation";
import { LEARNER, requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { loadPath } from "@/lib/progress";
import { sweepExpired, traineeQuizzes } from "@/lib/quiz";
import { fmtDate } from "@/lib/format";
import { Empty, PageHeader, Progress, StatusBadge } from "@/components/ui";
import { ActionButton } from "@/components/forms";
import { Icon } from "@/components/icons";
import { TopicStepper } from "@/components/Journey";
import MaterialItem, { type Mat } from "./MaterialItem";
import QuizCard from "./QuizCard";
import { finishLearn, startTopic } from "../actions";

const GROUPS: [string, string][] = [["video", "Videos"], ["reading", "Reading"], ["quickref", "Quick references"], ["link", "Links"]];

export default async function TopicPage({ params }: { params: Promise<{ topicId: string }> }) {
  const u = await requirePage(LEARNER);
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
        back={{ href: "/learn", label: "My journey" }}
        title={t.title}
        subtitle={<span className="flex flex-wrap items-center gap-2"><span className="font-mono">{t.id}</span>{t.phase && <span>· {t.phase}</span>}<StatusBadge status={t.state} /></span>}
              />

      {t.state !== "locked" && (
        <div className="card mb-6 p-5 sm:p-6">
          <TopicStepper stage={t.state} />
          <div className="mt-5 flex flex-col gap-4 rounded-xl bg-slate-50 p-4 sm:flex-row sm:items-center">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700"><Icon name="compass" className="h-5 w-5" /></span>
            <div className="flex-1 text-sm">
              <div className="font-semibold text-slate-900">What to do now</div>
              <p className="mt-0.5 text-slate-600">
                {t.state === "not_started" && "Look through the material below, then start the topic. Your Learn days count from the moment you start."}
                {t.state === "learn" && (videosLeft > 0
                  ? `Work through the videos (${videosLeft} left). After each one, write a one-line takeaway and repeat the steps in the SAP tenant. Read the documents and quick reference alongside.`
                  : "All videos are done. Review the documents and your notes, then finish Learn to open the quizzes.")}
                {t.state === "prove" && "Request each quiz below. When your mentor unlocks it, take it in one sitting. Then present this topic in the next Wednesday or Friday slot."}
                {t.state === "done" && `Completed on ${fmtDate(t.done_at)}. Well done – topics that depend on this one are now open on your path.`}
              </p>
            </div>
            {t.state === "not_started" && <ActionButton action={startTopic.bind(null, t.id)} className="btn-primary" pendingText="Starting…">Start topic</ActionButton>}
            {t.state === "learn" && videosLeft === 0 && <ActionButton action={finishLearn.bind(null, t.id)} className="btn-success" pendingText="Saving…">Finish Learn</ActionButton>}
            {t.state === "prove" && <a href="#prove" className="btn-primary">Go to quizzes</a>}
            {t.state === "done" && <Link href="/learn" className="btn-secondary">Back to my path</Link>}
          </div>
        </div>
      )}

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
                  <span className={`flex h-5 w-5 items-center justify-center rounded-full ${p.done ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-400"}`}><Icon name={p.done ? "check" : "lock"} className="h-3 w-3" strokeWidth={2.5} /></span>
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
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm text-slate-600"><Icon name="lock" className="h-4 w-4 shrink-0" />
          This topic is locked. Complete {t.activePrereqs.filter((p) => !p.done).map((p) => `${p.id} ${p.title}`).join(", ")} first.
        </div>
      )}

      {started && t.prove_brief && (
        <section className="mb-8 overflow-hidden rounded-xl border border-indigo-200 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-indigo-100 bg-indigo-50 px-5 py-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white"><Icon name="present" className="h-4 w-4" /></span>
            <div>
              <h2 className="text-base">Prove brief</h2>
              <p className="text-xs text-indigo-700">What you will present at the end of this topic – keep it in mind while you learn.</p>
            </div>
          </div>
          <div className="whitespace-pre-wrap px-5 py-4 text-sm leading-relaxed text-slate-700">{t.prove_brief}</div>
        </section>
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
                    {label} <span className="font-normal normal-case">· {list.some((m) => m.url) ? `${list.filter((m) => m.done).length}/${list.filter((m) => m.url).length} done` : "coming soon"}</span>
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

      <section id="prove" className="scroll-mt-24">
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
