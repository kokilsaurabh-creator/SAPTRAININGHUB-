"use client";
import { useMemo, useState, useTransition } from "react";
import { ConfirmDialog } from "@/components/forms";

export type ReviewItem = {
  position: number; type: "single" | "multi" | "written"; level: string; text: string;
  options: { key: string; text: string }[]; correct: string[]; selected: string[]; written: string | null;
  justify: boolean; justifyText: string | null; points: number; justifyPoints: number; choiceMax: number;
  auto: number | null; manual: number | null; justAwarded: number | null; modelAnswer: string | null; scoringGuide: string | null;
};

const f = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export default function ReviewForm({
  items, feedback, graded, max, action,
}: {
  items: ReviewItem[]; feedback: string | null; graded: boolean; max: number;
  action: (finalise: boolean, fd: FormData) => Promise<{ error?: string; ok?: string }>;
}) {
  const [marks, setMarks] = useState<Record<string, string>>(() => {
    const m: Record<string, string> = {};
    for (const it of items) {
      if (it.type === "written") m[`m_${it.position}`] = it.manual === null ? "" : String(it.manual);
      if (it.justify) m[`j_${it.position}`] = it.justAwarded === null ? "" : String(it.justAwarded);
    }
    return m;
  });
  const [fb, setFb] = useState(feedback ?? "");
  const [msg, setMsg] = useState<{ error?: string; ok?: string } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();

  const total = useMemo(() => items.reduce((s, it) => {
    const base = it.type === "written" ? Number(marks[`m_${it.position}`] || 0) : it.auto ?? 0;
    return s + base + (it.justify ? Number(marks[`j_${it.position}`] || 0) : 0);
  }, 0), [items, marks]);
  const unmarked = Object.values(marks).filter((v) => v === "").length;

  const send = (finalise: boolean) => start(async () => {
    const fd = new FormData();
    for (const [k, v] of Object.entries(marks)) fd.set(k, v);
    fd.set("feedback", fb);
    const r = await action(finalise, fd);
    setMsg(r);
    setConfirm(false);
  });

  const markInput = (name: string, mx: number) => (
    <div className="flex items-center gap-1.5">
      <input
        type="number" min={0} max={mx} step={0.5} className={`input w-20 ${marks[name] === "" ? "border-amber-400" : ""}`}
        value={marks[name]} onChange={(e) => setMarks({ ...marks, [name]: e.target.value })}
      />
      <span className="text-sm text-slate-500">/ {f(mx)}</span>
    </div>
  );

  return (
    <div>
      <div className="space-y-4">
        {items.map((it) => {
          const choiceOk = it.type !== "written" && (it.auto ?? 0) > 0;
          return (
            <div key={it.position} className="card p-5">
              <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-slate-700">Q{it.position}</span>
                <span className={it.level === "basic" ? "badge-sky" : "badge-indigo"}>{it.level === "basic" ? "Basic" : "Advanced"}</span>
                <span className="badge-slate capitalize">{it.type}</span>
                <span className="text-slate-500">{f(it.points)} pts{it.justify ? ` (incl. ${f(it.justifyPoints)} for reason)` : ""}</span>
                {it.type !== "written" && (
                  <span className={`ml-auto ${choiceOk ? "badge-emerald" : "badge-rose"}`}>{choiceOk ? "Correct" : "Wrong"} · {f(it.auto ?? 0)}/{f(it.choiceMax)}</span>
                )}
              </div>
              <p className="whitespace-pre-wrap text-sm text-slate-900">{it.text}</p>

              {it.type !== "written" && (
                <ul className="mt-3 space-y-1.5">
                  {it.options.map((o) => {
                    const sel = it.selected.includes(o.key);
                    const cor = it.correct.includes(o.key);
                    return (
                      <li key={o.key} className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${cor ? "border-emerald-300 bg-emerald-50" : sel ? "border-rose-300 bg-rose-50" : "border-slate-200"}`}>
                        <span className="w-4 font-semibold text-slate-500">{o.key}</span>
                        <span className="flex-1">{o.text}</span>
                        {sel && <span className="badge-indigo">Selected</span>}
                        {cor && <span className="badge-emerald">Correct</span>}
                      </li>
                    );
                  })}
                </ul>
              )}
              {it.type !== "written" && it.selected.length === 0 && <p className="mt-2 text-xs text-amber-600">Not answered</p>}

              {it.type === "written" && (
                <div className="mt-3 grid gap-3 lg:grid-cols-2">
                  <div>
                    <div className="label">Trainee answer</div>
                    <div className="min-h-[80px] whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">{it.written || <span className="text-slate-400">Not answered</span>}</div>
                  </div>
                  <div className="space-y-2 text-sm">
                    {it.modelAnswer && <div><div className="label">Model answer</div><div className="whitespace-pre-wrap rounded-lg bg-emerald-50 p-3 text-emerald-900">{it.modelAnswer}</div></div>}
                    {it.scoringGuide && <div><div className="label">Scoring guide</div><div className="whitespace-pre-wrap rounded-lg bg-indigo-50 p-3 text-indigo-900">{it.scoringGuide}</div></div>}
                  </div>
                  <div className="lg:col-span-2"><div className="label">Marks</div>{markInput(`m_${it.position}`, it.choiceMax)}</div>
                </div>
              )}

              {it.justify && (
                <div className="mt-3 rounded-lg border border-slate-200 p-3">
                  <div className="label">Trainee reason (Why?)</div>
                  <p className="mb-2 text-sm">{it.justifyText || <span className="text-slate-400">No reason given</span>}</p>
                  {it.modelAnswer && it.type !== "written" && <p className="mb-2 text-xs text-emerald-800"><b>Model reason:</b> {it.modelAnswer}</p>}
                  {it.scoringGuide && it.type !== "written" && <p className="mb-2 text-xs text-indigo-800"><b>Guide:</b> {it.scoringGuide}</p>}
                  <div className="label">Reason marks</div>
                  {markInput(`j_${it.position}`, it.justifyPoints)}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="card sticky bottom-0 mt-6 p-5 shadow-lg">
        <label className="label">Feedback for the trainee (they see this with the score)</label>
        <textarea className="input" rows={3} value={fb} onChange={(e) => setFb(e.target.value)} maxLength={2000} />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="text-sm">
            Total <b className="text-lg text-slate-900">{f(total)}</b> / {f(max)} <span className="text-slate-500">({max ? Math.round((total / max) * 1000) / 10 : 0}%)</span>
            {unmarked > 0 && <span className="ml-2 text-amber-600">{unmarked} mark{unmarked === 1 ? "" : "s"} to enter</span>}
          </div>
          <div className="ml-auto flex gap-2">
            <button className="btn-secondary" disabled={pending} onClick={() => send(false)}>{pending && !confirm ? "Saving…" : "Save draft"}</button>
            <button className="btn-success" disabled={pending || unmarked > 0} onClick={() => setConfirm(true)}>{graded ? "Update result" : "Finalise"}</button>
          </div>
        </div>
        {msg?.error && <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{msg.error}</p>}
        {msg?.ok && !msg.error && <p className="mt-3 text-sm text-emerald-700">{msg.ok}</p>}
      </div>

      <ConfirmDialog
        open={confirm}
        title={graded ? "Update the released result?" : "Finalise and release the result?"}
        confirmLabel={graded ? "Update" : "Finalise"}
        busy={pending}
        onCancel={() => setConfirm(false)}
        onConfirm={() => send(true)}
        body={<>The trainee will see the total score <b>{f(total)} / {f(max)}</b> and your feedback. They do not see correct answers or per-question marks.</>}
      />
    </div>
  );
}
