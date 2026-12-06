import "server-only";
import { db } from "./db";
import { UserError } from "./action";

export const PROGRAM_STATUSES = ["on_track", "needs_support", "on_hold", "extended", "completed", "exited"] as const;
export type ProgramStatus = (typeof PROGRAM_STATUSES)[number];
export const PROGRAM_LABEL: Record<string, string> = {
  on_track: "On track", needs_support: "Needs support", on_hold: "On hold", extended: "Extended", completed: "Completed", exited: "Exited",
};
export const PROGRAM_BADGE: Record<string, string> = {
  on_track: "badge-emerald", needs_support: "badge-amber", on_hold: "badge-slate", extended: "badge-sky", completed: "badge-indigo", exited: "badge-slate",
};

export type Program = {
  start: string | null; planned: string | null; actual: string | null; status: string; note: string | null;
  daysLeft: number | null; late: boolean;
};

/** SQL select list for programme fields of users alias `u` (dates as YYYY-MM-DD strings, days left in IST). */
export const programRow = (r: Record<string, unknown>): Program => {
  const status = (r.p_status as string) ?? "on_track";
  const daysLeft = r.p_days_left === null || r.p_days_left === undefined ? null : Number(r.p_days_left);
  const closed = status === "completed" || status === "exited";
  return {
    start: (r.p_start as string) ?? null, planned: (r.p_planned as string) ?? null, actual: (r.p_actual as string) ?? null,
    status, note: (r.p_note as string) ?? null, daysLeft: closed ? null : daysLeft,
    late: !closed && status !== "on_hold" && daysLeft !== null && daysLeft < 0,
  };
};

/** Calendar days from programme start to planned end: sum of target days of active required topics. */
export async function requiredDays(): Promise<number> {
  const [r] = await db()`select coalesce(sum(coalesce(learn_days, 0) + coalesce(prove_days, 0)), 0)::int as d
    from topics where active and required_for_completion`;
  return r.d;
}

/** Changes a trainee's programme status, keeps history, extends the plan after a hold, stamps the actual end. */
export async function changeProgramStatus(userId: string, next: string, note: string | null, byId: string | null) {
  if (!PROGRAM_STATUSES.includes(next as ProgramStatus)) throw new UserError("Choose a valid status.");
  const sql = db();
  const [u] = await sql`select status from users where id = ${userId} and role = 'trainee'`;
  if (!u) throw new UserError("Trainee not found.");
  if (u.status === next) {
    await sql`update users set status_note = ${note} where id = ${userId}`;
    return;
  }
  let paused = 0;
  if (u.status === "on_hold") {
    const [h] = await sql`select ((now() at time zone 'Asia/Kolkata')::date - (changed_at at time zone 'Asia/Kolkata')::date)::int as d
      from user_status_history where user_id = ${userId} and new_status = 'on_hold' order by changed_at desc limit 1`;
    paused = Math.max(0, h?.d ?? 0);
  }
  await sql.transaction([
    sql`insert into user_status_history (user_id, old_status, new_status, paused_days, note, changed_by)
        values (${userId}, ${u.status}, ${next}, ${paused}, ${note}, ${byId})`,
    sql`update users set status = ${next}, status_note = ${note},
          planned_end_date = case when planned_end_date is null then null else planned_end_date + ${paused}::int end,
          actual_end_date = case when ${next} in ('completed', 'exited') then coalesce(actual_end_date, (now() at time zone 'Asia/Kolkata')::date) else null end
        where id = ${userId}`,
  ]);
}

/** After a topic is marked done: complete the programme when every active required topic is done. */
export async function checkCompletion(userId: string, byId: string) {
  const sql = db();
  const [r] = await sql`select count(*)::int as total, count(*) filter (where s.status is distinct from 'done')::int as open,
      (select status from users where id = ${userId}) as current
    from topics t left join topic_status s on s.topic_id = t.id and s.user_id = ${userId}
    where t.active and t.required_for_completion`;
  if (r.total > 0 && r.open === 0 && r.current !== "completed" && r.current !== "exited") {
    await changeProgramStatus(userId, "completed", "All required topics done", byId);
  }
}
