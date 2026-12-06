"use client";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { saveAnswer, submitQuiz } from "../actions";
import { ConfirmDialog } from "@/components/forms";
import { Icon } from "@/components/icons";

export type RunnerItem = {
  position: number;
  q: { level: string; type: "single" | "multi" | "written"; text: string; options: { key: string; text: string }[]; justify: boolean };
  selected: string[];
  written: string;
  justify: string;
};
type Ans = { selected: string[]; written: string; justify: string };
type SaveState = "idle" | "saving" | "saved" | "error";

export const JUSTIFY_MIN = 10;
const answered = (it: RunnerItem, a: Ans) => (it.q.type === "written" ? a.written.trim().length > 0 : a.selected.length > 0);
const reasonMissing = (it: RunnerItem, a: Ans) => it.q.justify && a.justify.trim().length < JUSTIFY_MIN;
const finished = (it: RunnerItem, a: Ans) => answered(it, a) && !reasonMissing(it, a);

function fmtClock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${h ? `${h}:` : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(sec).padStart(2, "0")}`;
}

export default function QuizRunner({ attemptId, title, items, deadline, serverNow }: { attemptId: string; title: string; items: RunnerItem[]; deadline: string | null; serverNow: string }) {
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, Ans>>(() =>
    Object.fromEntries(items.map((i) => [i.position, { selected: i.selected, written: i.written, justify: i.justify }])),
  );
  const [save, setSave] = useState<SaveState>("idle");
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [submitting, startSubmit] = useTransition();
  const timers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});
  const pendingSaves = useRef(new Set<Promise<unknown>>());
  const latest = useRef(answers);
  latest.current = answers;

  const offset = useRef(new Date(serverNow).getTime() - Date.now());
  const deadlineMs = deadline ? new Date(deadline).getTime() : null;
  const [left, setLeft] = useState<number | null>(deadlineMs ? deadlineMs - (Date.now() + offset.current) : null);
  const autoSubmitted = useRef(false);

  const persist = useCallback((pos: number) => {
    const a = latest.current[pos];
    setSave("saving");
    const p = saveAnswer(attemptId, pos, a).then((r) => {
      if ("error" in r && r.error) { setSave("error"); setSaveErr(r.error); }
      else { setSave("saved"); setSaveErr(null); }
    }).catch(() => { setSave("error"); setSaveErr("Could not save. Check your connection."); });
    pendingSaves.current.add(p);
    p.finally(() => pendingSaves.current.delete(p));
  }, [attemptId]);

  const flush = useCallback(async () => {
    for (const [pos, t] of Object.entries(timers.current)) { clearTimeout(t); delete timers.current[Number(pos)]; persist(Number(pos)); }
    await Promise.allSettled([...pendingSaves.current]);
  }, [persist]);

  const update = (pos: number, patch: Partial<Ans>, debounce: boolean) => {
    setAnswers((prev) => {
      const next = { ...prev, [pos]: { ...prev[pos], ...patch } };
      latest.current = next;
      return next;
    });
    clearTimeout(timers.current[pos]);
    if (debounce) {
      setSave("saving");
      timers.current[pos] = setTimeout(() => { delete timers.current[pos]; persist(pos); }, 800);
    } else {
      persist(pos);
    }
  };

  const doSubmit = useCallback(() => {
    startSubmit(async () => {
      await flush();
      const r = await submitQuiz(attemptId);
      if (r?.error) { setSave("error"); setSaveErr(r.error); setConfirm(false); }
    });
  }, [attemptId, flush]);

  useEffect(() => {
    if (!deadlineMs) return;
    const tick = () => {
      const l = deadlineMs - (Date.now() + offset.current);
      setLeft(l);
      if (l <= 0 && !autoSubmitted.current) { autoSubmitted.current = true; doSubmit(); }
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [deadlineMs, doSubmit]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (Object.keys(timers.current).length || pendingSaves.current.size) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const it = items[idx];
  const a = answers[it.position];
  const unanswered = items.filter((i) => !answered(i, answers[i.position])).length;
  const missingReasons = items.map((i, k) => (reasonMissing(i, answers[i.position]) ? k + 1 : 0)).filter(Boolean);
  const unfinished = items.filter((i) => !finished(i, answers[i.position])).length;
  const basicCount = items.filter((i) => i.q.level === "basic").length;
  const timeUp = left !== null && left <= 0;

  return (
    <div className="mx-auto max-w-5xl">
      <div className="sticky top-[60px] z-20 -mx-4 mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:top-0 lg:-mx-8 lg:px-8">
        <div className="min-w-0">
          <div className="truncate font-semibold text-slate-900">{title}</div>
          <div className="text-xs text-slate-500">
            {items.length - unfinished}/{items.length} complete ·{" "}
            {save === "saving" ? "Saving…" : save === "saved" ? <span className="text-emerald-600">All changes saved</span> : save === "error" ? <span className="text-rose-600">{saveErr}</span> : "Answers save automatically"}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {left !== null && (
            <div className={`rounded-lg px-3 py-1.5 font-mono text-sm font-semibold tabular-nums ${left < 60000 ? "bg-rose-100 text-rose-700" : left < 300000 ? "bg-amber-100 text-amber-700" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>
              <span className="inline-flex items-center gap-1.5"><Icon name="clock" className="h-4 w-4" />{fmtClock(left)}</span>
            </div>
          )}
          <button className="btn-primary" onClick={() => setConfirm(true)} disabled={submitting}>Submit</button>
        </div>
      </div>

      {timeUp && <div className="mb-4 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">Time is up – submitting your answers…</div>}

      <div className="grid gap-6 lg:grid-cols-[1fr_220px]">
        <div className="card p-5 sm:p-7">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-slate-500">Question {idx + 1} of {items.length}</span>
            <span className={it.q.level === "basic" ? "badge-sky" : "badge-indigo"}>{it.q.level === "basic" ? "Basic" : "Advanced"}</span>
            {it.q.type === "multi" && <span className="badge-amber">Select all that apply</span>}
          </div>
          <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-slate-900">{it.q.text}</p>

          <div className="mt-5 space-y-2">
            {it.q.type === "written" ? (
              <textarea
                className="input min-h-[180px]"
                value={a.written}
                disabled={timeUp || submitting}
                onChange={(e) => update(it.position, { written: e.target.value }, true)}
                placeholder="Write your answer…"
              />
            ) : (
              it.q.options.map((o) => {
                const checked = a.selected.includes(o.key);
                return (
                  <label key={o.key} className={`flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 text-sm transition ${checked ? "border-indigo-500 bg-indigo-50" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"}`}>
                    <input
                      type={it.q.type === "single" ? "radio" : "checkbox"}
                      name={`q${it.position}`}
                      className="mt-0.5 accent-indigo-600"
                      checked={checked}
                      disabled={timeUp || submitting}
                      onChange={() => {
                        const sel = it.q.type === "single" ? [o.key] : checked ? a.selected.filter((k) => k !== o.key) : [...a.selected, o.key].sort();
                        update(it.position, { selected: sel }, false);
                      }}
                    />
                    <span><span className="mr-1.5 font-semibold text-slate-500">{o.key}.</span>{o.text}</span>
                  </label>
                );
              })
            )}
          </div>

          {it.q.justify && (
            <div className="mt-4">
              <label className="label">Why? <span className="text-rose-600">*</span> (required, {JUSTIFY_MIN}–200 characters)</label>
              <input
                className="input"
                maxLength={200}
                value={a.justify}
                disabled={timeUp || submitting}
                onChange={(e) => update(it.position, { justify: e.target.value }, true)}
                placeholder="Give your reason"
              />
              <div className="mt-1 flex justify-between text-xs">
                <span className={a.justify.trim().length < JUSTIFY_MIN ? "text-amber-600" : "text-emerald-600"}>{a.justify.trim().length < JUSTIFY_MIN ? `Give your reason – at least ${JUSTIFY_MIN} characters` : "Reason recorded"}</span>
                <span className="text-slate-400">{a.justify.length}/200</span>
              </div>
            </div>
          )}

          <div className="mt-6 flex justify-between border-t border-slate-100 pt-4">
            <button className="btn-secondary" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>← Previous</button>
            {idx < items.length - 1 ? (
              <button className="btn-primary" onClick={() => setIdx(idx + 1)}>Next →</button>
            ) : (
              <button className="btn-success" onClick={() => setConfirm(true)}>Review &amp; submit</button>
            )}
          </div>
        </div>

        <aside className="card h-fit p-4 lg:sticky lg:top-24">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Questions</div>
          {[["Basic", 0, basicCount], ["Advanced", basicCount, items.length]].map(([label, from, to]) =>
            (to as number) > (from as number) ? (
              <div key={label as string} className="mb-3">
                <div className="mb-1.5 text-[11px] text-slate-400">{label}</div>
                <div className="grid grid-cols-8 gap-1.5 lg:grid-cols-5">
                  {items.slice(from as number, to as number).map((q, k) => {
                    const i = (from as number) + k;
                    const done = finished(q, answers[q.position]);
                    return (
                      <button
                        key={q.position}
                        onClick={() => setIdx(i)}
                        className={`h-8 rounded-md text-xs font-medium cursor-pointer ${i === idx ? "ring-2 ring-indigo-500 ring-offset-1" : ""} ${done ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                      >
                        {i + 1}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null,
          )}
          <div className="mt-2 flex gap-3 text-[11px] text-slate-500">
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-indigo-600" />Complete</span>
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-slate-200" />Unfinished</span>
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={confirm && missingReasons.length > 0}
        title="Reasons still needed"
        confirmLabel={`Go to question ${missingReasons[0] ?? ""}`}
        onCancel={() => setConfirm(false)}
        onConfirm={() => { setIdx((missingReasons[0] ?? 1) - 1); setConfirm(false); }}
        body={<p>Every question with a <b>Why?</b> box needs a reason of at least {JUSTIFY_MIN} characters before you can submit. Missing on question{missingReasons.length > 1 ? "s" : ""} {missingReasons.join(", ")}.</p>}
      />
      <ConfirmDialog
        open={confirm && missingReasons.length === 0}
        title="Submit your answers?"
        confirmLabel="Submit"
        busy={submitting}
        onCancel={() => setConfirm(false)}
        onConfirm={doSubmit}
        body={
          unanswered > 0
            ? <p><b className="text-amber-700">{unanswered} question{unanswered === 1 ? " is" : "s are"} not answered.</b> You cannot change answers after submitting.</p>
            : <p>All questions answered. You cannot change answers after submitting.</p>
        }
      />
    </div>
  );
}
