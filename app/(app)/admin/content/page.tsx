import Link from "next/link";
import { ADMIN, requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { Empty, PageHeader } from "@/components/ui";
import TopicForm, { type Topic } from "./TopicForm";

export const metadata = { title: "Content" };

export default async function ContentPage() {
  await requirePage(ADMIN);
  const sql = db();
  const topics = (await sql`select t.*,
      (select count(*) from materials m where m.topic_id = t.id and m.active)::int as n_mat,
      (select count(*) from materials m where m.topic_id = t.id and m.active and m.url is null)::int as n_missing
    from topics t order by t.seq, t.id`) as (Topic & { n_mat: number; n_missing: number })[];

  return (
    <div>
      <PageHeader title="Content" subtitle="Topics and their learning material (SharePoint links)." />
      <details className="card mb-6 group">
        <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 font-medium">
          <span>Add topic</span><span className="btn-primary btn-sm group-open:hidden">+ Add topic</span>
        </summary>
        <div className="border-t border-slate-100 px-5 py-4"><TopicForm all={topics} /></div>
      </details>

      {topics.length === 0 ? (
        <Empty title="No topics yet">Add the first topic above, or run db/seed.sql.</Empty>
      ) : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Seq</th><th>Topic</th><th>Phase</th><th>Prerequisites</th><th>Target days</th><th>Material</th><th></th></tr></thead>
            <tbody>
              {topics.map((t) => (
                <tr key={t.id} className={t.active ? "" : "opacity-60"}>
                  <td>{t.seq}</td>
                  <td>
                    <div className="font-medium text-slate-900"><span className="mr-1.5 font-mono text-xs text-slate-500">{t.id}</span>{t.title}</div>
                    {!t.active && <span className="badge-slate mt-1">Inactive</span>}
                    {t.required_for_completion && <span className="badge-indigo mt-1">Required</span>}
                  </td>
                  <td>{t.phase ?? "–"}</td>
                  <td className="font-mono text-xs">{t.prerequisites.length ? t.prerequisites.join(", ") : "–"}</td>
                  <td className="whitespace-nowrap text-xs">Learn {t.learn_days ?? "–"} · Prove {t.prove_days ?? "–"}</td>
                  <td className="whitespace-nowrap">
                    {t.n_mat} items
                    {t.n_missing > 0 && <div className="text-xs text-amber-600">{t.n_missing} without link</div>}
                  </td>
                  <td className="text-right"><Link href={`/admin/content/${encodeURIComponent(t.id)}`} className="btn-secondary btn-sm">Edit</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
