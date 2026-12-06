"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { requestQuiz, startQuiz } from "../../quiz/actions";
import { ConfirmDialog } from "@/components/forms";
import type { TraineeQuiz } from "@/lib/quiz";

function score(s: number, m: number) {
  const p = m ? Math.round((s / m) * 1000) / 10 : 0;
  const f = (n: number) => (Number.isInteger(n) ? n : n.toFixed(1));
  return `${f(s)} / ${f(m)} (${p}%)`;
}

export default function QuizCard({ q, canAct }: { q: TraineeQuiz; canAct: boolean }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const st = q.state;

  const doRequest = () => start(async () => { setErr(null); const r = await requestQuiz(q.id); if (r.error) setErr(r.error); });
  const doStart = () => start(async () => { setErr(null); const r = await startQuiz(q.id); if (r?.error) { setErr(r.error); setConfirm(false); } });

  let right: React.ReactNode = null;
  let note: React.ReactNode = null;
  switch (st.kind) {
    case "unavailable":
      right = <span className="badge-slate">Not available yet</span>;
      break;
    case "request":
      right = canAct ? <button className="btn-primary btn-sm" disabled={pending} onClick={doRequest}>{pending ? "Sending…" : st.retake ? "Request retake" : "Request quiz"}</button> : null;
      break;
    case "order_locked":
      right = <span className="badge-slate">Locked</span>;
      note = `Opens after you submit ${st.after}.`;
      break;
    case "waiting":
      right = <span className="badge-amber">Waiting for mentor</span>;
      break;
    case "start":
      right = <button className="btn-success btn-sm" onClick={() => setConfirm(true)}>{st.retake ? "Retake available – Start" : "Start"}</button>;
      break;
    case "resume":
      right = <Link href={`/quiz/${st.attemptId}`} className="btn-primary btn-sm">Resume</Link>;
      break;
    case "submitted":
      right = <span className="badge-amber">Submitted</span>;
      note = "Submitted – your mentor will share the result.";
      break;
    case "graded":
      right = <span className="badge-emerald">Score {score(st.score, st.max)}</span>;
      break;
  }

  return (
    <li className="px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-slate-900">{q.title}</div>
          <div className="text-xs text-slate-500">
            {q.questions} questions · {q.time_limit_min ? `${q.time_limit_min} min` : "no time limit"}{q.covers ? ` · ${q.covers}` : ""}
            {q.attemptsUsed > 0 ? ` · ${q.attemptsUsed} attempt${q.attemptsUsed === 1 ? "" : "s"}` : ""}
          </div>
        </div>
        {right}
      </div>
      {note && <div className="mt-1 text-xs text-slate-500">{note}</div>}
      {q.lastGraded && st.kind !== "graded" && (
        <div className="mt-1 text-xs text-slate-500">Score that counts (latest graded): {score(q.lastGraded.score, q.lastGraded.max)}</div>
      )}
      {st.kind === "graded" && st.feedback && (
        <div className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600"><span className="text-xs font-medium text-slate-400">Mentor feedback: </span>{st.feedback}</div>
      )}
      {err && <div className="mt-1 text-xs text-rose-600">{err}</div>}
      <ConfirmDialog
        open={confirm}
        title={`Start ${q.title}?`}
        busy={pending}
        confirmLabel="Start quiz"
        onCancel={() => setConfirm(false)}
        onConfirm={doStart}
        body={
          <div className="space-y-2">
            <p><b>{q.questions} questions</b> · {q.time_limit_min ? <><b>{q.time_limit_min} minutes</b>. The timer keeps running if you close the page, and the quiz is submitted automatically at zero.</> : "no time limit."}</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Answer on your own. Do <b>not</b> use AI tools, search or other people for answers.</li>
              <li>Answers save automatically. You can move between questions before submitting.</li>
              <li>Questions with a <b>Why?</b> box need a short reason (at least 10 characters) before you can submit.</li>
              <li>After you submit, your mentor reviews the paper and shares the result.</li>
            </ul>
          </div>
        }
      />
    </li>
  );
}
