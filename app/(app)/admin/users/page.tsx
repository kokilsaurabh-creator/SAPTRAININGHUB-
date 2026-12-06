import { ADMIN, requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/format";
import { Empty, PageHeader } from "@/components/ui";
import { ActionForm, ConfirmAction, SubmitButton } from "@/components/forms";
import { createUser, resetPassword, setUserActive, updateUser } from "../actions";
import { requiredDays } from "@/lib/program";
import { DaysLeft, ProgramDates, ProgramStatusBadge } from "@/components/ProgramBadge";
import ProgramDatesInput from "./ProgramDatesInput";

export const metadata = { title: "Users" };

type U = { id: string; code: string; name: string; email: string | null; role: string; mentor_id: string | null; mentor_name: string | null; joined_on: string | null; active: boolean; must_change_password: boolean;
  p_start: string | null; p_planned: string | null; p_actual: string | null; p_status: string; p_days_left: number | null };

function UserFields({ u, mentors, days }: { u?: U; mentors: { id: string; name: string; code: string }[]; days: number }) {
  const joined = u?.joined_on ? new Date(u.joined_on).toISOString().slice(0, 10) : "";
  return (
    <>
      <div className="sm:col-span-2">
        <label className="label">Name</label>
        <input name="name" className="input" defaultValue={u?.name} required />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Email (optional)</label>
        <input name="email" type="email" className="input" defaultValue={u?.email ?? ""} />
      </div>
      <div>
        <label className="label">Role</label>
        <select name="role" className="input" defaultValue={u?.role ?? "trainee"}>
          <option value="trainee">Trainee</option>
          <option value="mentor">Mentor</option>
          <option value="admin">Admin</option>
        </select>
      </div>
      <div>
        <label className="label">Mentor</label>
        <select name="mentor_id" className="input" defaultValue={u?.mentor_id ?? ""}>
          <option value="">— None —</option>
          {mentors.filter((m) => m.id !== u?.id).map((m) => <option key={m.id} value={m.id}>{m.name} ({m.code})</option>)}
        </select>
      </div>
      <div>
        <label className="label">Joined on</label>
        <input name="joined_on" type="date" className="input" defaultValue={joined} />
      </div>
      <ProgramDatesInput start={u?.p_start} planned={u?.p_planned} requiredDays={days} />
    </>
  );
}

export default async function UsersPage() {
  await requirePage(ADMIN);
  const sql = db();
  const days = await requiredDays();
  const users = (await sql`select u.id, u.code, u.name, u.email, u.role, u.mentor_id, m.name as mentor_name, u.joined_on, u.active, u.must_change_password,
      to_char(u.program_start_date, 'YYYY-MM-DD') as p_start, to_char(u.planned_end_date, 'YYYY-MM-DD') as p_planned,
      to_char(u.actual_end_date, 'YYYY-MM-DD') as p_actual, u.status as p_status,
      (u.planned_end_date - (now() at time zone 'Asia/Kolkata')::date)::int as p_days_left
    from users u left join users m on m.id = u.mentor_id order by u.active desc, u.role, u.code`) as U[];
  const mentors = users.filter((u) => u.role !== "trainee" && u.active).map((u) => ({ id: u.id, name: u.name, code: u.code }));
  const roleCls: Record<string, string> = { admin: "badge-indigo", mentor: "badge-sky", trainee: "badge-slate" };

  return (
    <div>
      <PageHeader title="Users" subtitle="Add trainees and mentors, reset passwords, deactivate leavers." />

      <details className="card mb-6 group">
        <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 font-medium">
          <span>Add user</span><span className="btn-primary btn-sm group-open:hidden">+ Add user</span>
        </summary>
        <ActionForm action={createUser} resetOnOk className="border-t border-slate-100 px-5 py-4">
          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="label">User code (login id)</label>
              <input name="code" className="input uppercase" placeholder="EXP-T01" required />
            </div>
            <UserFields mentors={mentors} days={days} />
            <div>
              <label className="label">Temporary password</label>
              <input name="password" className="input" minLength={8} required placeholder="min 8 characters" />
            </div>
          </div>
          <div className="mt-4"><SubmitButton>Add user</SubmitButton></div>
        </ActionForm>
      </details>

      {users.length === 0 ? (
        <Empty title="No users yet" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead>
              <tr><th>Code</th><th>Name</th><th>Role</th><th>Mentor</th><th>Programme</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className={u.active ? "" : "opacity-60"}>
                  <td className="font-mono text-xs">{u.code}</td>
                  <td>
                    <div className="font-medium text-slate-900">{u.name}</div>
                    {u.email && <div className="text-xs text-slate-500">{u.email}</div>}
                  </td>
                  <td><span className={roleCls[u.role]}>{u.role}</span></td>
                  <td>{u.mentor_name ?? "–"}</td>
                  <td>
                    {u.role === "trainee" ? (
                      <div className="space-y-1">
                        <ProgramDates start={u.p_start} planned={u.p_planned} actual={u.p_actual} />
                        <div className="flex items-center gap-1.5 text-xs"><ProgramStatusBadge status={u.p_status} />
                          <DaysLeft daysLeft={u.p_days_left} late={u.p_days_left !== null && u.p_days_left < 0} status={u.p_status} /></div>
                      </div>
                    ) : <span className="text-xs text-slate-400">Joined {fmtDate(u.joined_on)}</span>}
                  </td>
                  <td>
                    {u.active ? <span className="badge-emerald">Active</span> : <span className="badge-slate">Inactive</span>}
                    {u.must_change_password && u.active && <div className="mt-1 text-xs text-amber-600">Temp password</div>}
                  </td>
                  <td className="min-w-[260px]">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <details className="w-full text-right">
                        <summary className="btn-secondary btn-sm list-none">Edit</summary>
                        <ActionForm action={updateUser.bind(null, u.id)} className="mt-2 grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-left sm:grid-cols-2">
                          <UserFields u={u} mentors={mentors} days={days} />
                          <div className="sm:col-span-2"><SubmitButton className="btn-primary btn-sm">Save</SubmitButton></div>
                        </ActionForm>
                      </details>
                      <details className="w-full text-right">
                        <summary className="btn-secondary btn-sm list-none">Reset password</summary>
                        <ActionForm action={resetPassword.bind(null, u.id)} resetOnOk className="mt-2 flex gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-left">
                          <input name="password" className="input" minLength={8} required placeholder="New temporary password" />
                          <SubmitButton className="btn-primary btn-sm">Reset</SubmitButton>
                        </ActionForm>
                      </details>
                      {u.active ? (
                        <ConfirmAction
                          action={setUserActive.bind(null, u.id, false)}
                          label="Deactivate"
                          className="btn-danger btn-sm"
                          tone="danger"
                          title={`Deactivate ${u.name}?`}
                          body="They are signed out at once and cannot log in. Their history is kept. You can reactivate later."
                          confirmLabel="Deactivate"
                        />
                      ) : (
                        <ConfirmAction action={setUserActive.bind(null, u.id, true)} label="Reactivate" title={`Reactivate ${u.name}?`} confirmLabel="Reactivate" />
                      )}
                    </div>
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
