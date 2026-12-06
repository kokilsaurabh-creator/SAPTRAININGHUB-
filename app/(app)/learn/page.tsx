import Link from "next/link";
import { LEARNER, requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { loadPath, type PathTopic } from "@/lib/progress";
import { sweepExpired } from "@/lib/quiz";
import { Empty, Progress, StatusBadge } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ActionButton } from "@/components/forms";
import { startTopic } from "./actions";
import { programRow } from "@/lib/program";
import { fmtDate } from "@/lib/format";

export const metadata = { title: "My journey" };

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function nextStep(t: PathTopic): { title: string; text: string; cta: string } {
  if (t.state === "not_started") return { title: `Start ${t.title}`, text: "Open the topic to see the videos, documents and quizzes, then start when you are ready.", cta: "Open topic" };
  if (t.state === "learn") {
    const left = t.videos - t.videosDone;
    return left > 0
      ? { title: `Continue learning: ${t.title}`, text: `${left} video${left === 1 ? "" : "s"} left. Watch, write a one-line takeaway and practise in the SAP tenant.`, cta: "Continue" }
      : { title: `Finish Learn: ${t.title}`, text: "All videos are done. Review the documents, then finish Learn to unlock the quizzes.", cta: "Finish Learn" };
  }
  if (t.state === "prove") return { title: `Prove it: ${t.title}`, text: "Request your quizzes, then present the topic in the next Wednesday or Friday slot.", cta: "Go to quizzes" };
  return { title: t.title, text: "", cta: "Open" };
}

const JOURNEY = [
  { icon: "play", title: "Learn", text: "Watch the videos and read the source documents. After each video, write a one-line takeaway in your own words." },
  { icon: "laptop", title: "Practise", text: "Repeat every step in the SAP S/4HANA Cloud tenant. Keep your own notes – they become your reference later." },
  { icon: "quiz", title: "Prove", text: "Request each quiz. Your mentor unlocks it, and you get a fresh paper drawn just for you." },
  { icon: "present", title: "Present", text: "Present the topic in a Wednesday or Friday slot. A senior plays the client and your mentor signs the topic off." },
];

export default async function LearnPage() {
  const u = await requirePage(LEARNER);
  await sweepExpired();
  const sql = db();
  const [path, [counts]] = await Promise.all([
    loadPath(u.id),
    sql`select
      (select count(*) from material_progress mp join materials m on m.id = mp.material_id where mp.user_id = ${u.id} and m.type = 'video')::int as videos,
      (select count(*) from attempts where user_id = ${u.id} and status = 'graded')::int as graded,
      (select m.name from users me left join users m on m.id = me.mentor_id where me.id = ${u.id}) as mentor,
      (select to_char(program_start_date, 'YYYY-MM-DD') from users where id = ${u.id}) as p_start,
      (select to_char(planned_end_date, 'YYYY-MM-DD') from users where id = ${u.id}) as p_planned,
      (select to_char(actual_end_date, 'YYYY-MM-DD') from users where id = ${u.id}) as p_actual,
      (select status from users where id = ${u.id}) as p_status,
      (select (planned_end_date - (now() at time zone 'Asia/Kolkata')::date)::int from users where id = ${u.id}) as p_days_left`,
  ]);
  const first = u.name.split(" ")[0];
  const done = path.filter((t) => t.state === "done").length;
  const isNew = path.every((t) => t.state === "locked" || t.state === "not_started");
  const firstOpen = path.find((t) => t.state === "not_started");
  const current =
    path.filter((t) => t.state === "learn" || t.state === "prove").sort((a, b) => (b.lastActivity ?? "").localeCompare(a.lastActivity ?? ""))[0] ?? firstOpen;
  const prog = programRow(counts);
  const programStrip = u.role === "trainee" && (prog.start || prog.planned) ? (
    <div className={`mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border px-5 py-3 text-sm ${prog.late ? "border-rose-200 bg-rose-50" : "border-slate-200 bg-white"}`}>
      <span className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Your programme</span>
      <span>Started <b>{fmtDate(prog.start)}</b></span>
      <span>{prog.actual ? <>Completed <b>{fmtDate(prog.actual)}</b></> : <>Planned completion <b>{fmtDate(prog.planned)}</b></>}</span>
      {prog.status === "on_hold" ? <span className="badge-slate">On hold</span>
        : prog.late ? <span className="font-medium text-rose-700">{-(prog.daysLeft ?? 0)} days past the plan – talk to your mentor</span>
        : prog.daysLeft !== null ? <span className={prog.daysLeft <= 7 ? "font-medium text-amber-700" : "text-slate-600"}>{prog.daysLeft} days left</span> : null}
    </div>
  ) : null;
  const overall = path.length ? Math.round((done / path.length) * 100) : 0;

  const phases: { name: string; topics: PathTopic[] }[] = [];
  for (const t of path) {
    const name = t.phase || "Programme";
    const last = phases[phases.length - 1];
    if (last && last.name === name) last.topics.push(t);
    else phases.push({ name, topics: [t] });
  }
  let n = 0;

  return (
    <div>
      {!isNew && programStrip}
      {isNew ? (
        <section className="mb-8 overflow-hidden rounded-2xl bg-ink-950 text-white shadow-sm">
          <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.2fr_1fr] lg:p-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-400">Welcome to Expound</p>
              <h1 className="mt-3 text-2xl font-semibold leading-snug text-white sm:text-3xl">
                {greeting()}, {first}. Your journey to <span className="text-sky-400">SAP S/4HANA</span> consultant starts here.
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300">
                Over the coming weeks you will learn SAP S/4HANA Cloud Public Edition for Materials Management and Sales &amp; Distribution –
                from the organisation structure and master data to full business processes such as Procure to Pay.
                You move at your own pace. Each topic follows the same rhythm: learn it, practise it, prove it, present it.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                {firstOpen && (
                  <ActionButton action={startTopic.bind(null, firstOpen.id)} className="btn bg-sky-500 px-5 py-2.5 text-white hover:bg-sky-400" pendingText="Starting…">
                    Start with {firstOpen.title} <Icon name="arrow" className="h-4 w-4" />
                  </ActionButton>
                )}
                <Link href="/guide" className="btn border border-white/15 px-5 py-2.5 text-slate-200 hover:bg-white/5">Read the programme guide</Link>
              </div>
              {counts.mentor && <p className="mt-5 text-xs text-slate-400">Your mentor: <span className="text-slate-200">{counts.mentor}</span> – reach out with any doubt.</p>}
            </div>
            <ol className="space-y-3">
              {JOURNEY.map((s, i) => (
                <li key={s.title} className="flex gap-4 rounded-xl border border-white/10 bg-white/[0.03] p-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-sky-300"><Icon name={s.icon} className="h-4 w-4" /></span>
                  <div>
                    <div className="text-sm font-medium text-white">{i + 1}. {s.title}</div>
                    <div className="mt-0.5 text-xs leading-relaxed text-slate-400">{s.text}</div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1>{greeting()}, {first}</h1>
              <p className="muted mt-1">Here is where you are on your journey.</p>
            </div>
            <Link href="/guide" className="btn-ghost"><Icon name="compass" className="h-4 w-4" /> Programme guide</Link>
          </div>

          <div className="mb-8 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
            {current ? (
              <Link href={`/learn/${encodeURIComponent(current.id)}`} className="group relative overflow-hidden rounded-2xl bg-ink-950 p-6 text-white shadow-sm">
                <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-sky-500/10 blur-2xl" />
                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-400">Your next step</div>
                <div className="mt-2 text-xl font-semibold">{nextStep(current).title}</div>
                <p className="mt-2 max-w-lg text-sm text-slate-300">{nextStep(current).text}</p>
                <div className="mt-5 flex items-center gap-4">
                  <span className="btn bg-sky-500 text-white group-hover:bg-sky-400">{nextStep(current).cta} <Icon name="arrow" className="h-4 w-4" /></span>
                  {current.state !== "not_started" && (
                    <span className="text-xs text-slate-400">{current.countableDone}/{current.countable} items done</span>
                  )}
                </div>
              </Link>
            ) : (
              <div className="rounded-2xl bg-emerald-600 p-6 text-white">
                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-100">All caught up</div>
                <div className="mt-2 text-xl font-semibold">Every available topic is complete or waiting on your mentor.</div>
              </div>
            )}
            <div className="card card-pad">
              <div className="flex items-baseline justify-between">
                <div className="text-sm font-medium text-slate-700">Overall progress</div>
                <div className="text-2xl font-semibold text-slate-900">{overall}%</div>
              </div>
              <div className="mt-3"><Progress value={overall} tone="emerald" /></div>
              <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
                {[["Topics done", `${done}/${path.length}`], ["Videos", counts.videos], ["Quizzes graded", counts.graded]].map(([l, v]) => (
                  <div key={l as string} className="rounded-lg bg-slate-50 py-2.5">
                    <dt className="text-[11px] text-slate-500">{l}</dt>
                    <dd className="text-lg font-semibold text-slate-900">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </>
      )}

      {u.role === "mentor" && (
        <p className="mb-6 rounded-xl border border-indigo-200 bg-indigo-50 px-5 py-3 text-sm text-indigo-800">
          You are learning as a mentor. An admin unlocks your quizzes, marks your topics and finalises your results. Your attempts are kept separate from trainees&apos;.
        </p>
      )}
      {isNew && programStrip}
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h2>Your learning path</h2>
          <p className="muted mt-0.5">Topics unlock as you complete their prerequisites. Within that, choose your own order.</p>
        </div>
      </div>

      {path.length === 0 ? (
        <Empty title="Your path is being prepared">Your mentor will publish the first topics shortly.</Empty>
      ) : (
        <div className="space-y-8">
          {phases.map((ph) => (
            <section key={ph.name + ph.topics[0].id}>
              <div className="mb-3 flex items-center gap-3">
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">{ph.name}</span>
                <span className="h-px flex-1 bg-slate-200" />
                <span className="text-xs text-slate-400">{ph.topics.filter((t) => t.state === "done").length}/{ph.topics.length} done</span>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {ph.topics.map((t) => {
                  n += 1;
                  const pctDone = t.state === "done" ? 100 : t.countable ? (t.countableDone / t.countable) * 100 : 0;
                  const locked = t.state === "locked";
                  const inner = (
                    <div className="flex gap-4">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-semibold ${
                          t.state === "done" ? "bg-emerald-100 text-emerald-700" : locked ? "bg-slate-100 text-slate-400" : t.state === "not_started" ? "bg-sky-50 text-sky-700" : "bg-indigo-100 text-indigo-700"
                        }`}
                      >
                        {t.state === "done" ? <Icon name="check" className="h-5 w-5" strokeWidth={2.4} /> : locked ? <Icon name="lock" className="h-4 w-4" /> : n}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className={`font-semibold ${locked ? "text-slate-500" : "text-slate-900"}`}>{t.title}</div>
                          <StatusBadge status={t.state} />
                        </div>
                        {locked ? (
                          <p className="mt-1.5 text-xs text-slate-500">Unlocks after {t.activePrereqs.filter((p) => !p.done).map((p) => p.title).join(" and ")}</p>
                        ) : (
                          <>
                            {t.description && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">{t.description}</p>}
                            <div className="mt-3 flex items-center gap-3">
                              <div className="flex-1"><Progress value={pctDone} tone={t.state === "done" ? "emerald" : "indigo"} /></div>
                              <span className="text-[11px] text-slate-400">{t.countable ? `${t.videosDone}/${t.videos} videos` : "Material coming soon"}</span>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  );
                  return locked ? (
                    <div key={t.id} className="rounded-xl border border-dashed border-slate-200 bg-white/60 p-4">{inner}</div>
                  ) : (
                    <Link key={t.id} href={`/learn/${encodeURIComponent(t.id)}`} className={`card p-4 transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md ${current?.id === t.id ? "ring-2 ring-indigo-500/30" : ""}`}>
                      {inner}
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
