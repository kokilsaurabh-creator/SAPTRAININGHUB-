"use client";
import { useState, useTransition } from "react";
import { markMaterial, undoMaterial } from "../actions";
import { Icon } from "@/components/icons";

export type Mat = { id: string; type: string; title: string; url: string | null; minutes: number | null; done: boolean; takeaway: string | null };

export default function MaterialItem({ m, canMark }: { m: Mat; canMark: boolean }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(m.takeaway ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const isVideo = m.type === "video";
  const tooShort = isVideo && text.trim().length < 15;

  const save = () =>
    start(async () => {
      setErr(null);
      const r = await markMaterial(m.id, text);
      if (r.error) setErr(r.error);
      else setEditing(false);
    });
  const undo = () =>
    start(async () => {
      const r = await undoMaterial(m.id);
      if (r.error) setErr(r.error);
    });

  return (
    <li className="px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${m.done ? "bg-emerald-500 text-white" : "border border-slate-300 text-transparent"}`}><Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.5} /></span>
        <div className="min-w-0 flex-1">
          <div className={`text-sm font-medium ${m.url ? "text-slate-900" : "text-slate-400"}`}>{m.title}</div>
          {m.minutes ? <div className="text-xs text-slate-400">{m.minutes} min</div> : null}
        </div>
        {m.url ? (
          <div className="flex flex-wrap gap-1.5">
            <a href={m.url} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm">Open ↗</a>
            {canMark && !m.done && !editing && (
              <button className="btn-primary btn-sm" onClick={() => (isVideo ? setEditing(true) : setEditing(true))}>Mark as done</button>
            )}
            {canMark && m.done && (
              <button className="btn-ghost btn-sm" onClick={undo} disabled={pending}>Undo</button>
            )}
          </div>
        ) : (
          <span className="badge-slate">Coming soon</span>
        )}
      </div>
      {m.done && m.takeaway && !editing && (
        <div className="ml-9 mt-1.5 rounded-lg bg-slate-50 px-3 py-1.5 text-sm text-slate-600">
          <span className="text-xs font-medium text-slate-400">Takeaway: </span>{m.takeaway}
          {canMark && <button className="ml-2 text-xs text-indigo-600" onClick={() => setEditing(true)}>Edit</button>}
        </div>
      )}
      {editing && (
        <div className="ml-9 mt-2 flex flex-col gap-2 sm:flex-row">
          <input
            className="input"
            autoFocus
            maxLength={500}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !tooShort && save()}
            placeholder={isVideo ? "One-line takeaway (required, min 15 characters)" : "One-line takeaway (optional)"}
          />
          <div className="flex gap-2">
            <button className="btn-primary btn-sm" onClick={save} disabled={pending || tooShort}>{pending ? "Saving…" : "Save"}</button>
            <button className="btn-ghost btn-sm" onClick={() => { setEditing(false); setErr(null); }}>Cancel</button>
          </div>
        </div>
      )}
      {isVideo && editing && tooShort && <div className="ml-9 mt-1 text-xs text-slate-400">{text.trim().length}/15 characters</div>}
      {err && <div className="ml-9 mt-1 text-xs text-rose-600">{err}</div>}
    </li>
  );
}
