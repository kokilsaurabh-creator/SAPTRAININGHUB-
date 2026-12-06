"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { LEARNER, requireAction } from "@/lib/auth";
import { act, UserError } from "@/lib/action";
import { startAttempt, submitAttempt, type Snapshot } from "@/lib/quiz";
import { refresh } from "@/lib/revalidate";

export async function requestQuiz(quizId: string) {
  return act(async () => {
    const u = await requireAction(LEARNER);
    const sql = db();
    const [q] = await sql`select q.id from quizzes q join topic_status s on s.topic_id = q.topic_id and s.user_id = ${u.id}
      where q.id = ${quizId} and q.active and s.status in ('prove','done')`;
    if (!q) throw new UserError("Finish Learn for this topic first.");
    const [prev] = await sql`select p.id, p.title,
        exists (select 1 from attempts a where a.user_id = ${u.id} and a.quiz_id = p.id and a.status in ('submitted','graded')) as submitted
      from quizzes q join quizzes p on p.topic_id = q.topic_id and p.active and (p.seq, p.id) < (q.seq, q.id)
      where q.id = ${quizId} order by p.seq desc, p.id desc limit 1`;
    if (prev && !prev.submitted) throw new UserError(`Submit ${prev.title} first.`);
    await sql`insert into quiz_access (user_id, quiz_id, status, attempts_allowed, requested_at)
      values (${u.id}, ${quizId}, 'requested', 0, now())
      on conflict (user_id, quiz_id) do update set status = 'requested', requested_at = now()`;
    refresh();
    return "Request sent to your mentor.";
  });
}

export async function startQuiz(quizId: string) {
  const u = await requireAction(LEARNER);
  let id: string;
  try {
    id = await startAttempt(u.id, quizId);
  } catch (e) {
    if (e instanceof UserError) return { error: e.message };
    throw e;
  }
  refresh();
  redirect(`/quiz/${id}`);
}

async function ownOpenAttempt(userId: string, attemptId: string) {
  const sql = db();
  const [a] = await sql`select id, status, deadline_at, (deadline_at is not null and now() > deadline_at + interval '60 seconds') as late
    from attempts where id = ${attemptId} and user_id = ${userId}`;
  if (!a) throw new UserError("Attempt not found.");
  if (a.status !== "in_progress") throw new UserError("This attempt has already been submitted.");
  if (a.late) throw new UserError("Time is up. Your answers have been submitted.");
  return a;
}

export async function saveAnswer(attemptId: string, position: number, answer: { selected?: string[]; written?: string; justify?: string }) {
  try {
    const u = await requireAction(LEARNER);
    await ownOpenAttempt(u.id, attemptId);
    const sql = db();
    const [item] = await sql`select snapshot from attempt_items where attempt_id = ${attemptId} and position = ${position}`;
    if (!item) throw new UserError("Question not found.");
    const s = item.snapshot as Snapshot;
    const keys = new Set(s.options.map((o) => o.key));
    let selected = (answer.selected ?? []).filter((k) => keys.has(k));
    selected = [...new Set(selected)].sort();
    if (s.type === "single") selected = selected.slice(0, 1);
    if (s.type === "written") selected = [];
    const written = s.type === "written" ? (answer.written ?? "").slice(0, 10000) : null;
    const justify = s.justify ? (answer.justify ?? "").slice(0, 200) : null;
    await sql`update attempt_items set selected = ${selected}::text[], written = ${written}, justify_text = ${justify}
      where attempt_id = ${attemptId} and position = ${position}`;
    return { ok: true as const };
  } catch (e) {
    return { error: e instanceof UserError || (e instanceof Error && /signed in|allowed/.test(e.message)) ? e.message : "Could not save. Check your connection." };
  }
}

export async function submitQuiz(attemptId: string) {
  const u = await requireAction(LEARNER);
  const sql = db();
  const [a] = await sql`select id, status, (deadline_at is not null and now() >= deadline_at - interval '5 seconds') as time_up
    from attempts where id = ${attemptId} and user_id = ${u.id}`;
  if (!a) return { error: "Attempt not found." };
  if (a.status === "in_progress" && !a.time_up) {
    const missing = await sql`select position from attempt_items where attempt_id = ${attemptId}
      and (snapshot->>'justify')::boolean and length(trim(coalesce(justify_text, ''))) < 10 order by position`;
    if (missing.length) return { error: `Give a reason (at least 10 characters) for question ${missing.map((m) => m.position).join(", ")}.` };
  }
  if (a.status === "in_progress") await submitAttempt(attemptId);
  refresh();
  redirect(`/quiz/${attemptId}`);
}
