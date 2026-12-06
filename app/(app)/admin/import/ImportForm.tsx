"use client";
import { useRef, useState, useTransition } from "react";
import type { Report } from "@/lib/import";
import { checkImport, runImport } from "./actions";
import { ConfirmDialog } from "@/components/forms";

export default function ImportForm() {
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  const send = (fn: typeof checkImport) =>
    start(async () => {
      if (!file) return;
      setError(null);
      const fd = new FormData();
      fd.set("file", file);
      const r = await fn(fd);
      if (r.report) setReport(r.report);
      if (r.error) setError(r.error);
      if (r.imported) { setDone(true); setConfirm(false); }
      else setConfirm(false);
    });

  const ok = report && report.errors.length === 0;

  return (
    <div className="space-y-5">
      <div className="card card-pad">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            ref={input}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-700 hover:file:bg-indigo-100"
            onChange={(e) => { setFile(e.target.files?.[0] ?? null); setReport(null); setError(null); setDone(false); }}
          />
          <div className="flex gap-2">
            <button className="btn-secondary" disabled={!file || pending} onClick={() => send(checkImport)}>{pending && !confirm ? "Checking…" : "Check"}</button>
            <button className="btn-primary" disabled={!ok || pending || done} onClick={() => setConfirm(true)}>Import</button>
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-500">SCM_Question_Bank.xlsx, sheet “Questions”, max 5 MB. Excel is the master: Draft rows are ignored, and active questions missing from the file are retired.</p>
      </div>

      {error && <div className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      {done && <div className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Import complete. The question pools are updated.</div>}

      {report && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {[
              ["Active", report.totals.active, "text-emerald-600"],
              ["Retired in file", report.totals.retired, "text-slate-700"],
              ["Draft (ignored)", report.totals.draft, "text-slate-500"],
              ["New", report.totals.newQuestions, "text-indigo-600"],
              ["Updated", report.totals.updated, "text-slate-700"],
              ["Will be retired", report.totals.toRetire, report.totals.toRetire ? "text-amber-600" : "text-slate-700"],
              ["Errors", report.errors.length, report.errors.length ? "text-rose-600" : "text-emerald-600"],
            ].map(([l, v, c]) => (
              <div key={l as string} className="card px-4 py-3">
                <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{l}</div>
                <div className={`text-xl font-semibold ${c}`}>{v}</div>
              </div>
            ))}
          </div>
          {report.totals.toRetire > 0 && (
            <p className="text-sm text-amber-700">{report.totals.toRetire} active question{report.totals.toRetire === 1 ? "" : "s"} in the database {report.totals.toRetire === 1 ? "is" : "are"} not active in this file and will be retired.</p>
          )}

          {report.errors.length > 0 && (
            <div className="card">
              <div className="border-b border-slate-100 px-5 py-3 font-medium text-rose-700">Errors ({report.errors.length}) – fix in Excel and check again</div>
              <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto text-sm">
                {report.errors.map((e, i) => (
                  <li key={i} className="flex gap-3 px-5 py-2"><span className="w-16 shrink-0 font-mono text-xs text-slate-400">{e.row ? `Row ${e.row}` : ""}</span><span>{e.msg}</span></li>
                ))}
              </ul>
            </div>
          )}
          {report.warnings.length > 0 && (
            <div className="card">
              <div className="border-b border-slate-100 px-5 py-3 font-medium text-amber-700">Warnings ({report.warnings.length})</div>
              <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto text-sm">
                {report.warnings.map((e, i) => (
                  <li key={i} className="flex gap-3 px-5 py-2"><span className="w-16 shrink-0 font-mono text-xs text-slate-400">{e.row ? `Row ${e.row}` : ""}</span><span>{e.msg}</span></li>
                ))}
              </ul>
            </div>
          )}
          {report.perQuiz.length > 0 && (
            <div className="card overflow-x-auto">
              <div className="border-b border-slate-100 px-5 py-3 font-medium">Active questions per quiz after import</div>
              <table className="table">
                <thead><tr><th>Quiz</th><th>Basic (pool / draw)</th><th>Advanced (pool / draw)</th></tr></thead>
                <tbody>
                  {report.perQuiz.map((q) => (
                    <tr key={q.quiz_id} className={q.active ? "" : "opacity-50"}>
                      <td><span className="font-mono text-xs">{q.quiz_id}</span> <span className="text-slate-500">{q.title}</span></td>
                      <td className={q.basic < q.draw_basic ? "text-rose-600" : ""}>{q.basic} / {q.draw_basic}</td>
                      <td className={q.advanced < q.draw_advanced ? "text-rose-600" : ""}>{q.advanced} / {q.draw_advanced}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirm}
        title="Import questions?"
        busy={pending}
        confirmLabel="Import"
        onCancel={() => setConfirm(false)}
        onConfirm={() => send(runImport)}
        body={report && <>This writes {report.totals.active + report.totals.retired} questions ({report.totals.active} active) and retires {report.totals.toRetire}. Attempts already taken are not affected.</>}
      />
    </div>
  );
}
