import { db, num } from "./db";

export type QuizRow = {
  id: string; topic_id: string; seq: number; title: string; covers: string | null;
  draw_basic: number; draw_advanced: number; time_limit_min: number | null; pass_pct: number | null; active: boolean;
  pool_basic: number; pool_advanced: number; available: boolean;
};

export function isAvailable(q: { active: boolean; draw_basic: number; draw_advanced: number; pool_basic: number; pool_advanced: number }) {
  return q.active && q.draw_basic + q.draw_advanced > 0 && q.pool_basic >= q.draw_basic && q.pool_advanced >= q.draw_advanced;
}

export async function loadQuizzes(topicId?: string): Promise<QuizRow[]> {
  const sql = db();
  const rows = topicId
    ? await sql`select q.*,
        (select count(*) from questions x where x.quiz_id = q.id and x.level = 'basic' and x.status = 'active')::int as pool_basic,
        (select count(*) from questions x where x.quiz_id = q.id and x.level = 'advanced' and x.status = 'active')::int as pool_advanced
        from quizzes q where q.topic_id = ${topicId} order by q.seq, q.id`
    : await sql`select q.*,
        (select count(*) from questions x where x.quiz_id = q.id and x.level = 'basic' and x.status = 'active')::int as pool_basic,
        (select count(*) from questions x where x.quiz_id = q.id and x.level = 'advanced' and x.status = 'active')::int as pool_advanced
        from quizzes q join topics t on t.id = q.topic_id order by t.seq, q.seq, q.id`;
  return rows.map((r) => {
    const q = { ...r, pass_pct: r.pass_pct === null ? null : num(r.pass_pct) } as QuizRow;
    q.available = isAvailable(q);
    return q;
  });
}
