"use server";
import { db, num } from "@/lib/db";
import { STAFF, requireAction, type SessionUser } from "@/lib/auth";
import { act, UserError } from "@/lib/action";
import { refresh } from "@/lib/revalidate";
import type { Snapshot } from "@/lib/quiz";
import { changeProgramStatus, checkCompletion } from "@/lib/program";

/** Staff may act on trainees; a mentor's own learning (quizzes, topics, reviews) is handled by admins only. */
async function trainee(id: string, me: SessionUser) {
  const [t] = await db()`select id, role from users where id = ${id} and role in ('trainee', 'mentor')`;
  if (!t) throw new UserError("Learner not found.");
  if (t.role === "mentor") {
    if (me.role !== "admin") throw new UserError("Only an admin can act on a mentor's learning.");
    if (t.id === me.id) throw new UserError("You cannot approve your own learning.");
  }
}

export async function unlockQuiz(userId: string, quizId: string) {
  return act(async () => {
    const me = await requireAction(STAFF);
    await trainee(userId, me);
    const sql = db();
    const [q] = await sql`select id from quizzes where id = ${quizId}`;
    if (!q) throw new UserError("Quiz not found.");
    const [st] = await sql`select coalesce(qa.attempts_allowed, 0) as allowed,
        (select count(*)::int from attempts where user_id = ${userId} and quiz_id = ${quizId}) as used
      from (select 1) x left join quiz_access qa on qa.user_id = ${userId} and qa.quiz_id = ${quizId}`;
    if (st.allowed > st.used) throw new UserError("Already unlocked – the trainee can start now.");
    if (me.role === "mentor" && st.used >= 2) throw new UserError("A second retake needs an admin. Ask an admin to grant it.");
    await sql`insert into quiz_access (user_id, quiz_id, status, attempts_allowed, unlocked_at, unlocked_by)
      values (${userId}, ${quizId}, 'unlocked', ${st.used + 1}, now(), ${me.id})
      on conflict (user_id, quiz_id) do update set status = 'unlocked', attempts_allowed = ${st.used + 1},
        unlocked_at = now(), unlocked_by = ${me.id}`;
    refresh();
    return "Unlocked.";
  });
}

export async function moveToProve(userId: string, topicId: string) {
  return act(async () => {
    const me = await requireAction(STAFF);
    await trainee(userId, me);
    const sql = db();
    await sql`insert into topic_status (user_id, topic_id, status, started_at, learn_done_at) values (${userId}, ${topicId}, 'prove', now(), now())
      on conflict (user_id, topic_id) do update set status = 'prove', learn_done_at = coalesce(topic_status.learn_done_at, now())
      where topic_status.status = 'learn'`;
    refresh();
  });
}

export async function markTopicDone(userId: string, topicId: string, fd: FormData) {
  return act(async () => {
    const me = await requireAction(STAFF);
    await trainee(userId, me);
    const note = String(fd.get("note") ?? "").trim().slice(0, 1000) || null;
    await db()`insert into topic_status (user_id, topic_id, status, started_at, learn_done_at, done_at, done_by, mentor_note)
      values (${userId}, ${topicId}, 'done', now(), now(), now(), ${me.id}, ${note})
      on conflict (user_id, topic_id) do update set status = 'done', learn_done_at = coalesce(topic_status.learn_done_at, now()),
        done_at = now(), done_by = ${me.id}, mentor_note = ${note}`;
    await checkCompletion(userId, me.id);
    refresh();
    return "Topic marked done.";
  });
}

export async function reopenTopic(userId: string, topicId: string) {
  return act(async () => {
    const me = await requireAction(STAFF);
    await trainee(userId, me);
    await db()`update topic_status set status = 'prove', done_at = null, done_by = null where user_id = ${userId} and topic_id = ${topicId} and status = 'done'`;
    refresh();
  });
}

const half = (n: number) => Math.round(n * 2) === n * 2;

export async function saveReview(attemptId: string, finalise: boolean, fd: FormData) {
  return act(async () => {
    const me = await requireAction(STAFF);
    const sql = db();
    const [a] = await sql`select status, user_id from attempts where id = ${attemptId}`;
    if (!a) throw new UserError("Attempt not found.");
    await trainee(a.user_id, me);
    if (a.status === "in_progress") throw new UserError("The trainee has not submitted yet.");
    const items = await sql`select position, snapshot, auto_points from attempt_items where attempt_id = ${attemptId} order by position`;
    const missing: number[] = [];
    let total = 0;
    const rows = items.map((it) => {
      const s = it.snapshot as Snapshot;
      const read = (key: string, max: number, label: string) => {
        const raw = String(fd.get(key) ?? "").trim();
        if (raw === "") { missing.push(it.position); return null; }
        const v = Number(raw);
        if (!Number.isFinite(v) || v < 0 || v > max || !half(v)) throw new UserError(`Q${it.position}: ${label} must be 0 to ${max} in steps of 0.5.`);
        return v;
      };
      const manual = s.type === "written" ? read(`m_${it.position}`, num(s.points) - (s.justify ? num(s.justify_points) : 0), "marks") : null;
      const just = s.justify ? read(`j_${it.position}`, num(s.justify_points), "reason marks") : null;
      total += (s.type === "written" ? manual ?? 0 : num(it.auto_points)) + (just ?? 0);
      return { position: it.position, manual, just };
    });
    if (finalise && missing.length) throw new UserError(`Enter marks for question${missing.length > 1 ? "s" : ""} ${[...new Set(missing)].join(", ")} before finalising.`);
    const feedback = String(fd.get("feedback") ?? "").trim().slice(0, 2000) || null;
    await sql.transaction([
      sql`update attempt_items i set manual_points = r.manual, justify_awarded = r.just
          from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) as r(position int, manual numeric, just numeric)
          where i.attempt_id = ${attemptId} and i.position = r.position`,
      finalise
        ? sql`update attempts set feedback = ${feedback}, status = 'graded', total_points = ${total}, reviewed_by = ${me.id}, reviewed_at = now() where id = ${attemptId}`
        : sql`update attempts set feedback = ${feedback}, total_points = case when status = 'graded' then ${total} else total_points end where id = ${attemptId}`,
    ]);
    refresh();
    return finalise ? "Finalised – the trainee can now see the score." : "Draft saved.";
  });
}

export async function setProgramStatus(userId: string, fd: FormData) {
  return act(async () => {
    const me = await requireAction(STAFF);
    const status = String(fd.get("status") ?? "");
    const note = String(fd.get("status_note") ?? "").trim().slice(0, 1000) || null;
    await changeProgramStatus(userId, status, note, me.id);
    refresh();
    return "Programme status saved.";
  });
}
