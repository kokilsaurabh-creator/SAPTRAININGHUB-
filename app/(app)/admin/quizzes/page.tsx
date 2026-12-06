import { ADMIN, requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { loadQuizzes, type QuizRow } from "@/lib/quiz-pool";
import { Empty, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { saveQuiz } from "../actions";

export const metadata = { title: "Quizzes" };

function QuizFields({ q, topics }: { q?: QuizRow; topics: { id: string; title: string }[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      <div>
        <label className="label">Quiz id</label>
        <input name="id" className="input uppercase" defaultValue={q?.id} disabled={!!q} required={!q} placeholder="BP-Q4" />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Topic</label>
        <select name="topic_id" className="input" defaultValue={q?.topic_id} required>
          {topics.map((t) => <option key={t.id} value={t.id}>{t.id} · {t.title}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Sequence</label>
        <input name="seq" type="number" className="input" defaultValue={q?.seq ?? 1} required />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Covers</label>
        <input name="covers" className="input" defaultValue={q?.covers ?? ""} placeholder="Source 1" />
      </div>
      <div className="sm:col-span-6">
        <label className="label">Title</label>
        <input name="title" className="input" defaultValue={q?.title} required />
      </div>
      <div>
        <label className="label">Draw basic</label>
        <input name="draw_basic" type="number" min={0} className="input" defaultValue={q?.draw_basic ?? 10} required />
      </div>
      <div>
        <label className="label">Draw advanced</label>
        <input name="draw_advanced" type="number" min={0} className="input" defaultValue={q?.draw_advanced ?? 10} required />
      </div>
      <div>
        <label className="label">Time limit (min)</label>
        <input name="time_limit_min" type="number" min={1} className="input" defaultValue={q?.time_limit_min ?? ""} placeholder="No limit" />
      </div>
      <div>
        <label className="label">Pass % (hidden)</label>
        <input name="pass_pct" type="number" min={0} max={100} step="any" className="input" defaultValue={q?.pass_pct ?? ""} />
      </div>
      <label className="flex items-center gap-2 self-end pb-2 text-sm sm:col-span-2">
        <input type="checkbox" name="active" defaultChecked={q?.active ?? true} className="accent-indigo-600" /> Active
      </label>
    </div>
  );
}

function Pool({ have, need }: { have: number; need: number }) {
  if (need === 0) return <span className="text-slate-400">{have} / –</span>;
  const cls = have < need ? "text-rose-600" : have < need * 3 ? "text-amber-600" : "text-emerald-600";
  return <span className={cls}>{have} / {need}</span>;
}

export default async function QuizzesPage() {
  await requirePage(ADMIN);
  const topics = (await db()`select id, title from topics order by seq, id`) as { id: string; title: string }[];
  const quizzes = await loadQuizzes();

  return (
    <div>
      <PageHeader title="Quizzes" subtitle="Quiz settings and live question pools. Pool shows active questions / questions drawn per paper." />
      <details className="card mb-6 group">
        <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 font-medium">
          <span>Add quiz</span><span className="btn-primary btn-sm group-open:hidden">+ Add quiz</span>
        </summary>
        <ActionForm action={saveQuiz.bind(null, null)} resetOnOk className="border-t border-slate-100 px-5 py-4">
          <QuizFields topics={topics} />
          <div className="mt-4"><SubmitButton>Add quiz</SubmitButton></div>
        </ActionForm>
      </details>

      {quizzes.length === 0 ? (
        <Empty title="No quizzes yet" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Quiz</th><th>Topic</th><th>Basic pool</th><th>Advanced pool</th><th>Time</th><th>Pass %</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {quizzes.map((q) => (
                <tr key={q.id} className={q.active ? "" : "opacity-60"}>
                  <td>
                    <div className="font-medium text-slate-900">{q.title}</div>
                    <div className="text-xs text-slate-500"><span className="font-mono">{q.id}</span>{q.covers ? ` · ${q.covers}` : ""}</div>
                  </td>
                  <td className="font-mono text-xs">{q.topic_id}</td>
                  <td className="font-medium"><Pool have={q.pool_basic} need={q.draw_basic} /></td>
                  <td className="font-medium"><Pool have={q.pool_advanced} need={q.draw_advanced} /></td>
                  <td className="whitespace-nowrap">{q.time_limit_min ? `${q.time_limit_min} min` : "No limit"}</td>
                  <td>{q.pass_pct ?? "–"}</td>
                  <td>
                    {!q.active ? <span className="badge-slate">Inactive</span> : q.available ? <span className="badge-emerald">Available</span> : <span className="badge-rose">Not available</span>}
                  </td>
                  <td className="min-w-[90px] text-right">
                    <details>
                      <summary className="btn-secondary btn-sm list-none">Edit</summary>
                      <ActionForm action={saveQuiz.bind(null, q.id)} className="mt-2 w-[640px] max-w-[80vw] rounded-lg border border-slate-200 bg-slate-50 p-3 text-left">
                        <QuizFields q={q} topics={topics} />
                        <div className="mt-3"><SubmitButton className="btn-primary btn-sm">Save</SubmitButton></div>
                      </ActionForm>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
