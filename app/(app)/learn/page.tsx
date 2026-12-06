import Link from "next/link";
import { TRAINEE, requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { loadPath, type PathTopic } from "@/lib/progress";
import { sweepExpired } from "@/lib/quiz";
import { Empty, Progress, Stat, StatusBadge } from "@/components/ui";

export const metadata = { title: "My path" };

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function nextAction(t: PathTopic) {
  if (t.state === "not_started") return "Start this topic";
  if (t.state === "learn") return t.videos > t.videosDone ? `Watch the next video (${t.videosDone}/${t.videos} done)` : "All videos done – finish Learn";
  if (t.state === "prove") return "Take your quizzes and present in the next Wednesday or Friday slot";
  return "Done";
}

export default async function LearnPage() {
  const u = await requirePage(TRAINEE);
  await sweepExpired();
  const sql = db();
  const [path, [counts]] = await Promise.all([
    loadPath(u.id),
    sql`select
      (select count(*) from material_progress mp join materials m on m.id = mp.material_id where mp.user_id = ${u.id} and m.type = 'video')::int as videos,
      (select count(*) from attempts where user_id = ${u.id} and status = 'graded')::int as graded`,
  ]);
  const done = path.filter((t) => t.state === "done").length;
  const current =
    path.filter((t) => t.state === "learn" || t.state === "prove").sort((a, b) => (b.lastActivity ?? "").localeCompare(a.lastActivity ?? ""))[0] ??
    path.find((t) => t.state === "not_started");

  return (
    <div>
      <div className="mb-6">
        <h1>{greeting()}, {u.name.split(" ")[0]}</h1>
        <p className="muted mt-1">Your SCM training path. Work through topics at your own pace.</p>
      </div>

      {current && (
        <Link href={`/learn/${encodeURIComponent(current.id)}`} className="mb-6 block rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 p-5 text-white shadow-sm hover:from-indigo-700 hover:to-indigo-600">
          <div className="text-xs font-medium uppercase tracking-wide text-indigo-100">{current.state === "not_started" ? "Up next" : "Continue where you left off"}</div>
          <div className="mt-1 text-lg font-semibold">{current.id} · {current.title}</div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-indigo-100">
            {current.state !== "not_started" && <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs font-medium capitalize text-white">{current.state}</span>}
            {nextAction(current)} →
          </div>
        </Link>
      )}

      <div className="mb-8 grid grid-cols-3 gap-3 sm:gap-4">
        <Stat label="Topics done" value={`${done}/${path.length}`} tone="emerald" />
        <Stat label="Videos watched" value={counts.videos} tone="indigo" />
        <Stat label="Quizzes graded" value={counts.graded} />
      </div>

      <h2 className="mb-3">Topics</h2>
      {path.length === 0 ? (
        <Empty title="No topics yet">Your mentor will add topics soon.</Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {path.map((t) => {
            const pctDone = t.state === "done" ? 100 : t.countable ? (t.countableDone / t.countable) * 100 : 0;
            const body = (
              <>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-xs text-slate-400">{t.id}{t.phase ? ` · ${t.phase}` : ""}</span>
                  <StatusBadge status={t.state} />
                </div>
                <div className="mt-1.5 font-semibold text-slate-900">{t.title}</div>
                {t.state === "locked" ? (
                  <div className="mt-3 text-xs text-slate-500">
                    Needs: {t.activePrereqs.filter((p) => !p.done).map((p) => `${p.id} ${p.title}`).join(", ")}
                  </div>
                ) : (
                  <div className="mt-4">
                    <Progress value={pctDone} tone={t.state === "done" ? "emerald" : "indigo"} />
                    <div className="mt-1.5 text-xs text-slate-500">{t.countableDone}/{t.countable} items · {t.videosDone}/{t.videos} videos</div>
                  </div>
                )}
              </>
            );
            return t.state === "locked" ? (
              <div key={t.id} className="card card-pad bg-slate-50/80 opacity-80">{body}</div>
            ) : (
              <Link key={t.id} href={`/learn/${encodeURIComponent(t.id)}`} className="card card-pad transition hover:border-indigo-300 hover:shadow">{body}</Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
