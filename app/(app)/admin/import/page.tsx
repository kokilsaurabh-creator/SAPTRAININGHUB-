import { ADMIN, requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import ImportForm from "./ImportForm";

export const metadata = { title: "Import questions" };

export default async function ImportPage() {
  await requirePage(ADMIN);
  const log = await db()`select l.id, l.imported_at, l.summary, u.name from import_log l left join users u on u.id = l.imported_by order by l.imported_at desc limit 20`;
  return (
    <div>
      <PageHeader title="Import questions" subtitle="Upload the question bank, check the report, then import." />
      <ImportForm />
      <h2 className="mb-3 mt-10">Import history</h2>
      {log.length === 0 ? (
        <p className="muted">No imports yet.</p>
      ) : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>When</th><th>By</th><th>Active</th><th>Retired in file</th><th>New</th><th>Updated</th><th>Retired by import</th><th>Draft ignored</th></tr></thead>
            <tbody>
              {log.map((l) => (
                <tr key={l.id}>
                  <td className="whitespace-nowrap">{fmtDateTime(l.imported_at)}</td>
                  <td>{l.name ?? "–"}</td>
                  <td>{l.summary?.active ?? "–"}</td>
                  <td>{l.summary?.retired ?? "–"}</td>
                  <td>{l.summary?.newQuestions ?? "–"}</td>
                  <td>{l.summary?.updated ?? "–"}</td>
                  <td>{l.summary?.toRetire ?? "–"}</td>
                  <td>{l.summary?.draft ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
