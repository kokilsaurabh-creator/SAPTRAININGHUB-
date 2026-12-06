import "server-only";
import { db, num, numOrNull } from "./db";
import { UserError } from "./action";
import { isAvailable } from "./quiz-pool";

export type Snapshot = {
  id: string; level: "basic" | "advanced"; type: "single" | "multi" | "written"; text: string;
  options: { key: string; text: string }[]; correct: string[]; points: number;
  justify: boolean; justify_points: number; model_answer: string | null; scoring_guide: string | null;
};

/** Trainee-safe view of a snapshot: explicit field list only. */
export function publicQuestion(s: Snapshot) {
  return {
    level: s.level,
    type: s.type,
    text: s.text,
    options: s.options.map((o) => ({ key: o.key, text: o.text })),
    justify: s.justify,
  };
}

export function choicePoints(s: Snapshot) {
  return num(s.points) - (s.justify ? num(s.justify_points) : 0);
}

export function autoMark(s: Snapshot, selected: string[]): number | null {
  if (s.type === "written") return null;
  const a = [...new Set(selected)].sort().join(",");
  const b = [...new Set(s.correct)].sort().join(",");
  return a === b && a !== "" ? choicePoints(s) : 0;
}

/** Submits and auto-marks an in-progress attempt. Safe to call twice. */
export async function submitAttempt(attemptId: string) {
  const sql = db();
  const items = await sql`select i.position, i.snapshot, i.selected from attempt_items i
    join attempts a on a.id = i.attempt_id where i.attempt_id = ${attemptId} and a.status = 'in_progress'`;
  if (!items.length) return false;
  const rows = items.map((i) => ({ position: i.position, auto: autoMark(i.snapshot as Snapshot, i.selected as string[]) }));
  const autoTotal = rows.reduce((s, r) => s + (r.auto ?? 0), 0);
  const [, res] = await sql.transaction([
    sql`update attempt_items i set auto_points = r.auto from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) as r(position int, auto numeric)
        where i.attempt_id = ${attemptId} and i.position = r.position`,
    sql`update attempts set status = 'submitted', submitted_at = now(), auto_points = ${autoTotal}
        where id = ${attemptId} and status = 'in_progress' returning id`,
  ]);
  return (res as unknown[]).length > 0;
}

/** Submits any attempt more than 2 minutes past its deadline. Called on page loads (no cron). */
export async function sweepExpired() {
  const sql = db();
  const rows = await sql`select id from attempts where status = 'in_progress' and deadline_at is not null
    and deadline_at + interval '2 minutes' < now() limit 50`;
  for (const r of rows) await submitAttempt(r.id);
}

export type QuizState =
  | { kind: "unavailable" }
  | { kind: "request"; retake: boolean }
  | { kind: "order_locked"; after: string }
  | { kind: "waiting" }
  | { kind: "start"; retake: boolean }
  | { kind: "resume"; attemptId: string }
  | { kind: "submitted" }
  | { kind: "graded"; score: number; max: number; feedback: string | null };

export type TraineeQuiz = {
  id: string; title: string; covers: string | null; questions: number; time_limit_min: number | null;
  state: QuizState; lastGraded: { score: number; max: number; feedback: string | null } | null; attemptsUsed: number;
};

export async function traineeQuizzes(userId: string, topicId: string): Promise<TraineeQuiz[]> {
  const sql = db();
  const [quizzes, access, attempts] = await Promise.all([
    sql`select q.id, q.title, q.covers, q.draw_basic, q.draw_advanced, q.time_limit_min, q.active,
        (select count(*) from questions x where x.quiz_id = q.id and x.level = 'basic' and x.status = 'active')::int as pool_basic,
        (select count(*) from questions x where x.quiz_id = q.id and x.level = 'advanced' and x.status = 'active')::int as pool_advanced
        from quizzes q where q.topic_id = ${topicId} and q.active order by q.seq, q.id`,
    sql`select qa.quiz_id, qa.status, qa.attempts_allowed from quiz_access qa join quizzes q on q.id = qa.quiz_id
        where qa.user_id = ${userId} and q.topic_id = ${topicId}`,
    sql`select a.id, a.quiz_id, a.status, a.total_points, a.max_points, a.feedback, a.started_at from attempts a
        join quizzes q on q.id = a.quiz_id where a.user_id = ${userId} and q.topic_id = ${topicId} order by a.started_at desc`,
  ]);
  let prevTitle: string | null = null;
  let prevSubmitted = true;
  return quizzes.map((q) => {
    const acc = access.find((a) => a.quiz_id === q.id);
    const mine = attempts.filter((a) => a.quiz_id === q.id);
    const used = mine.length;
    const allowed = acc?.attempts_allowed ?? 0;
    const open = mine.find((a) => a.status === "in_progress");
    const latest = mine[0];
    const graded = mine.find((a) => a.status === "graded");
    const lastGraded = graded ? { score: num(graded.total_points), max: num(graded.max_points), feedback: graded.feedback } : null;
    let state: QuizState;
    if (open) state = { kind: "resume", attemptId: open.id };
    else if (!isAvailable(q as never)) state = { kind: "unavailable" };
    else if (used < allowed) state = { kind: "start", retake: used > 0 };
    else if (acc?.status === "requested") state = { kind: "waiting" };
    else if (latest?.status === "submitted") state = { kind: "submitted" };
    else if (latest?.status === "graded") state = { kind: "graded", score: num(latest.total_points), max: num(latest.max_points), feedback: latest.feedback };
    else if (!prevSubmitted && prevTitle) state = { kind: "order_locked", after: prevTitle };
    else state = { kind: "request", retake: used > 0 };
    prevSubmitted = mine.some((a) => a.status === "submitted" || a.status === "graded");
    prevTitle = q.title;
    return {
      id: q.id, title: q.title, covers: q.covers, questions: q.draw_basic + q.draw_advanced, time_limit_min: q.time_limit_min,
      state, lastGraded, attemptsUsed: used,
    };
  });
}

/** Draws a fresh paper and creates the attempt. Caller checks the session. */
export async function startAttempt(userId: string, quizId: string): Promise<string> {
  const sql = db();
  const [q] = await sql`select q.*, t.active as topic_active, s.status as topic_status from quizzes q
    join topics t on t.id = q.topic_id
    left join topic_status s on s.topic_id = q.topic_id and s.user_id = ${userId}
    where q.id = ${quizId}`;
  if (!q || !q.active || !q.topic_active) throw new UserError("This quiz is not available.");
  if (q.topic_status !== "prove" && q.topic_status !== "done") throw new UserError("Finish Learn for this topic first.");
  const open = await sql`select id from attempts where user_id = ${userId} and quiz_id = ${quizId} and status = 'in_progress'`;
  if (open.length) return open[0].id;
  const [acc] = await sql`select attempts_allowed, (select count(*)::int from attempts where user_id = ${userId} and quiz_id = ${quizId}) as used
    from quiz_access where user_id = ${userId} and quiz_id = ${quizId}`;
  if (!acc || acc.used >= acc.attempts_allowed) throw new UserError("Ask your mentor to unlock this quiz.");

  const pick = async (level: string, n: number) =>
    n > 0
      ? await sql`select id, level, type, text, options, correct, points, justify, justify_points, model_answer, scoring_guide
          from questions where quiz_id = ${quizId} and level = ${level} and status = 'active' order by random() limit ${n}`
      : [];
  const basic = await pick("basic", q.draw_basic);
  const adv = await pick("advanced", q.draw_advanced);
  if (basic.length < q.draw_basic || adv.length < q.draw_advanced) throw new UserError("This quiz is not available yet (question pool too small).");

  const drawn = [...basic, ...adv].map((r): Snapshot => ({
    id: r.id, level: r.level, type: r.type, text: r.text, options: r.options, correct: r.correct,
    points: num(r.points), justify: r.justify, justify_points: num(r.justify_points),
    model_answer: r.model_answer, scoring_guide: r.scoring_guide,
  }));
  const max = drawn.reduce((s, d) => s + d.points, 0);
  const id = crypto.randomUUID();
  const items = drawn.map((s, i) => ({ position: i + 1, question_id: s.id, snapshot: s }));
  const limit = numOrNull(q.time_limit_min);
  try {
    await sql.transaction([
      sql`insert into attempts (id, user_id, quiz_id, started_at, deadline_at, status, max_points, learner_role)
          values (${id}, ${userId}, ${quizId}, now(), case when ${limit}::int is null then null else now() + make_interval(mins => ${limit}::int) end, 'in_progress', ${max},
            (select case when role = 'mentor' then 'mentor' else 'trainee' end from users where id = ${userId}))`,
      sql`insert into attempt_items (attempt_id, position, question_id, snapshot)
          select ${id}, r.position, r.question_id, r.snapshot
          from jsonb_to_recordset(${JSON.stringify(items)}::jsonb) as r(position int, question_id text, snapshot jsonb)`,
    ]);
  } catch (e) {
    const again = await sql`select id from attempts where user_id = ${userId} and quiz_id = ${quizId} and status = 'in_progress'`;
    if (again.length) return again[0].id;
    throw e;
  }
  return id;
}
