import { notFound } from "next/navigation";
import { ADMIN, requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { Empty, PageHeader } from "@/components/ui";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import TopicForm, { type Topic } from "../TopicForm";
import { moveMaterial, saveMaterial, setMaterialActive } from "../../actions";

type M = { id: string; seq: number; type: string; title: string; url: string | null; minutes: number | null; active: boolean };

const TYPE_LABEL: Record<string, string> = { video: "Video", reading: "Reading", quickref: "Quick reference", link: "Link" };

function MaterialFields({ m }: { m?: M }) {
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      <div>
        <label className="label">Type</label>
        <select name="type" className="input" defaultValue={m?.type ?? "video"}>
          {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <div className="sm:col-span-4">
        <label className="label">Title</label>
        <input name="title" className="input" defaultValue={m?.title} required />
      </div>
      <div>
        <label className="label">Minutes</label>
        <input name="minutes" type="number" min={1} className="input" defaultValue={m?.minutes ?? ""} />
      </div>
      <div className="sm:col-span-6">
        <label className="label">SharePoint link</label>
        <input name="url" type="url" className="input" defaultValue={m?.url ?? ""} placeholder="https://expound.sharepoint.com/…" />
        <p className="mt-1 text-xs text-slate-500">In SharePoint: select the file → <b>Share</b> → <b>Copy link</b>, then paste here. Leave empty to show “Coming soon”.</p>
      </div>
      {m && (
        <label className="flex items-center gap-2 text-sm sm:col-span-6">
          <input type="checkbox" name="active" defaultChecked={m.active} className="accent-indigo-600" /> Active
        </label>
      )}
    </div>
  );
}

export default async function TopicEditPage({ params }: { params: Promise<{ topicId: string }> }) {
  await requirePage(ADMIN);
  const { topicId } = await params;
  const id = decodeURIComponent(topicId);
  const sql = db();
  const [topic] = (await sql`select * from topics where id = ${id}`) as Topic[];
  if (!topic) notFound();
  const all = (await sql`select id, title from topics order by seq, id`) as { id: string; title: string }[];
  const mats = (await sql`select id, seq, type, title, url, minutes, active from materials where topic_id = ${id} order by seq, id`) as M[];

  return (
    <div>
      <PageHeader title={`${topic.id} · ${topic.title}`} back={{ href: "/admin/content", label: "Content" }} />
      <div className="card card-pad mb-6">
        <h2 className="mb-4">Topic settings</h2>
        <TopicForm topic={topic} all={all} />
      </div>

      <div className="mb-3 flex items-center justify-between">
        <h2>Material</h2>
      </div>
      {mats.length === 0 ? (
        <Empty title="No material yet">Add videos, readings and quick references below.</Empty>
      ) : (
        <div className="card divide-y divide-slate-100">
          {mats.map((m, i) => (
            <div key={m.id} className={`px-5 py-3 ${m.active ? "" : "bg-slate-50 opacity-70"}`}>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex w-5 flex-col items-center text-xs">
                  {i > 0 ? <ActionButton action={moveMaterial.bind(null, m.id, -1)} className="cursor-pointer px-1 text-slate-400 hover:text-slate-800">▲</ActionButton> : <span className="px-1 text-slate-200">▲</span>}
                  {i < mats.length - 1 ? <ActionButton action={moveMaterial.bind(null, m.id, 1)} className="cursor-pointer px-1 text-slate-400 hover:text-slate-800">▼</ActionButton> : <span className="px-1 text-slate-200">▼</span>}
                </div>
                <span className="badge-slate">{TYPE_LABEL[m.type]}</span>
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-slate-900">{m.title}</div>
                  <div className="text-xs text-slate-500">
                    {m.id}{m.minutes ? ` · ${m.minutes} min` : ""} · {m.url ? <span className="text-emerald-600">link set</span> : <span className="text-amber-600">no link (Coming soon)</span>}
                    {!m.active && " · inactive"}
                  </div>
                </div>
                <div className="flex gap-1.5">
                  {m.url && <a href={m.url} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm">Test link ↗</a>}
                  <ActionButton action={setMaterialActive.bind(null, m.id, !m.active)}>{m.active ? "Deactivate" : "Activate"}</ActionButton>
                </div>
              </div>
              <details className="mt-2">
                <summary className="cursor-pointer text-xs text-indigo-600">Edit</summary>
                <ActionForm action={saveMaterial.bind(null, id, m.id)} className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <MaterialFields m={m} />
                  <div className="mt-3"><SubmitButton className="btn-primary btn-sm">Save</SubmitButton></div>
                </ActionForm>
              </details>
            </div>
          ))}
        </div>
      )}

      <div className="card card-pad mt-6">
        <h3 className="mb-3">Add material</h3>
        <ActionForm action={saveMaterial.bind(null, id, null)} resetOnOk>
          <MaterialFields />
          <div className="mt-3"><SubmitButton>Add material</SubmitButton></div>
        </ActionForm>
      </div>
    </div>
  );
}
