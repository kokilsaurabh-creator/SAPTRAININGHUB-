import "server-only";
import { db } from "./db";
import { daysSince } from "./format";
import { programRow, type Program } from "./program";

export type TraineeSummary = {
  id: string; code: string; name: string; mentor_id: string | null; mentor_name: string | null; joined_on: string | null;
  topicsDone: number; current: { id: string; title: string; segment: "learn" | "prove"; days: number; target: number | null; late: boolean } | null;
  others: number;
  program: Program;
};

export async function traineeSummaries(mentorId?: string | null): Promise<TraineeSummary[]> {
  const sql = db();
  const [trainees, statuses] = await Promise.all([
    sql`select u.id, u.code, u.name, u.mentor_id, m.name as mentor_name, u.joined_on,
          to_char(u.program_start_date, 'YYYY-MM-DD') as p_start, to_char(u.planned_end_date, 'YYYY-MM-DD') as p_planned,
          to_char(u.actual_end_date, 'YYYY-MM-DD') as p_actual, u.status as p_status, u.status_note as p_note,
          (u.planned_end_date - (now() at time zone 'Asia/Kolkata')::date)::int as p_days_left
        from users u
        left join users m on m.id = u.mentor_id where u.role = 'trainee' and u.active order by u.code`,
    sql`select s.user_id, s.topic_id, s.status, s.started_at, s.learn_done_at, t.title, t.learn_days, t.prove_days
        from topic_status s join topics t on t.id = s.topic_id and t.active`,
  ]);
  return trainees
    .filter((t) => !mentorId || t.mentor_id === mentorId)
    .map((t) => {
      const mine = statuses.filter((s) => s.user_id === t.id);
      const open = mine
        .filter((s) => s.status !== "done")
        .map((s) => {
          const segment = s.status as "learn" | "prove";
          const days = daysSince(segment === "learn" ? s.started_at : s.learn_done_at ?? s.started_at);
          const target = segment === "learn" ? s.learn_days : s.prove_days;
          return { id: s.topic_id, title: s.title, segment, days, target, late: target != null && days > target, started: s.started_at };
        })
        .sort((a, b) => (a.late === b.late ? new Date(b.started).getTime() - new Date(a.started).getTime() : a.late ? -1 : 1));
      const c = open[0];
      return {
        id: t.id, code: t.code, name: t.name, mentor_id: t.mentor_id, mentor_name: t.mentor_name, joined_on: t.joined_on,
        topicsDone: mine.filter((s) => s.status === "done").length,
        current: c ? { id: c.id, title: c.title, segment: c.segment, days: c.days, target: c.target, late: open.some((o) => o.late) } : null,
        others: Math.max(0, open.length - 1),
        program: programRow(t),
      };
    });
}
