import { ActionForm, SubmitButton } from "@/components/forms";
import { saveTopic } from "../actions";

export type Topic = { id: string; title: string; seq: number; phase: string | null; prerequisites: string[]; description: string | null; prove_brief: string | null; learn_days: number | null; prove_days: number | null; active: boolean; required_for_completion: boolean };

export default function TopicForm({ topic, all }: { topic?: Topic; all: { id: string; title: string }[] }) {
  return (
    <ActionForm action={saveTopic.bind(null, topic?.id ?? null)} resetOnOk={!topic}>
      <div className="grid gap-4 sm:grid-cols-6">
        <div>
          <label className="label">Topic id</label>
          <input name="id" className="input" defaultValue={topic?.id} disabled={!!topic} placeholder="3.2" required={!topic} />
        </div>
        <div className="sm:col-span-3">
          <label className="label">Title</label>
          <input name="title" className="input" defaultValue={topic?.title} required />
        </div>
        <div>
          <label className="label">Sequence</label>
          <input name="seq" type="number" className="input" defaultValue={topic?.seq} required />
        </div>
        <div>
          <label className="label">Phase</label>
          <input name="phase" className="input" defaultValue={topic?.phase ?? ""} placeholder="Master data" />
        </div>
        <div className="sm:col-span-6">
          <label className="label">Description</label>
          <textarea name="description" rows={2} className="input" defaultValue={topic?.description ?? ""} />
        </div>
        <div className="sm:col-span-6">
          <label className="label">Prove brief (shown to the trainee from Start – what they will present)</label>
          <textarea name="prove_brief" rows={5} className="input" defaultValue={topic?.prove_brief ?? ""} placeholder={"Scenario the senior (client) will give…\nWhat to cover in the presentation…\nWhat to demo live in the tenant…"} />
        </div>
        <div className="sm:col-span-4">
          <span className="label">Prerequisites</span>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2">
            {all.filter((t) => t.id !== topic?.id).map((t) => (
              <label key={t.id} className="flex items-center gap-1.5 text-sm">
                <input type="checkbox" name="prerequisites" value={t.id} defaultChecked={topic?.prerequisites.includes(t.id)} className="accent-indigo-600" />
                <span className="font-mono text-xs text-slate-500">{t.id}</span> {t.title}
              </label>
            ))}
            {all.length === 0 && <span className="text-sm text-slate-400">No other topics</span>}
          </div>
        </div>
        <div>
          <label className="label">Target days in Learn</label>
          <input name="learn_days" type="number" min={1} className="input" defaultValue={topic?.learn_days ?? ""} />
        </div>
        <div>
          <label className="label">Target days in Prove</label>
          <input name="prove_days" type="number" min={1} className="input" defaultValue={topic?.prove_days ?? ""} />
        </div>
        <label className="flex items-center gap-2 text-sm sm:col-span-6">
          <input type="checkbox" name="active" defaultChecked={topic?.active ?? true} className="accent-indigo-600" /> Active (visible to trainees)
        </label>
        <label className="flex items-center gap-2 text-sm sm:col-span-6">
          <input type="checkbox" name="required_for_completion" defaultChecked={topic?.required_for_completion ?? false} className="accent-indigo-600" />
          Required for programme completion (its target days count towards the planned end date)
        </label>
      </div>
      <div className="mt-4"><SubmitButton>{topic ? "Save topic" : "Add topic"}</SubmitButton></div>
    </ActionForm>
  );
}
