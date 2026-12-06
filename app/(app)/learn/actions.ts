"use server";
import { db } from "@/lib/db";
import { LEARNER, requireAction } from "@/lib/auth";
import { act, UserError } from "@/lib/action";
import { prereqsDone } from "@/lib/progress";
import { refresh } from "@/lib/revalidate";

export async function startTopic(topicId: string) {
  return act(async () => {
    const u = await requireAction(LEARNER);
    const sql = db();
    const [t] = await sql`select id from topics where id = ${topicId} and active`;
    if (!t) throw new UserError("Topic not found.");
    if (!(await prereqsDone(u.id, topicId))) throw new UserError("Finish the prerequisite topics first.");
    await sql`insert into topic_status (user_id, topic_id, status, started_at) values (${u.id}, ${topicId}, 'learn', now())
      on conflict (user_id, topic_id) do nothing`;
    refresh();
  });
}

export async function markMaterial(materialId: string, takeaway: string) {
  return act(async () => {
    const u = await requireAction(LEARNER);
    const sql = db();
    const [m] = await sql`select m.type, m.url, s.status from materials m
      join topics t on t.id = m.topic_id and t.active
      left join topic_status s on s.topic_id = m.topic_id and s.user_id = ${u.id}
      where m.id = ${materialId} and m.active`;
    if (!m) throw new UserError("Material not found.");
    if (!m.status) throw new UserError("Start the topic first.");
    if (!m.url) throw new UserError("This material is not available yet.");
    const t = takeaway.trim().slice(0, 500);
    if (m.type === "video" && t.length < 15) throw new UserError("Write a one-line takeaway (at least 15 characters).");
    await sql`insert into material_progress (user_id, material_id, takeaway) values (${u.id}, ${materialId}, ${t || null})
      on conflict (user_id, material_id) do update set takeaway = excluded.takeaway, done_at = now()`;
    refresh();
  });
}

export async function undoMaterial(materialId: string) {
  return act(async () => {
    const u = await requireAction(LEARNER);
    await db()`delete from material_progress where user_id = ${u.id} and material_id = ${materialId}`;
    refresh();
  });
}

export async function finishLearn(topicId: string) {
  return act(async () => {
    const u = await requireAction(LEARNER);
    const sql = db();
    const [s] = await sql`select status from topic_status where user_id = ${u.id} and topic_id = ${topicId}`;
    if (!s || s.status !== "learn") throw new UserError("This topic is not in Learn.");
    const [r] = await sql`select count(*)::int as open from materials m
      left join material_progress mp on mp.material_id = m.id and mp.user_id = ${u.id}
      where m.topic_id = ${topicId} and m.active and m.type = 'video' and m.url is not null and mp.material_id is null`;
    if (r.open > 0) throw new UserError(`Mark the remaining ${r.open} video${r.open === 1 ? "" : "s"} as done first.`);
    await sql`update topic_status set status = 'prove', learn_done_at = now() where user_id = ${u.id} and topic_id = ${topicId} and status = 'learn'`;
    refresh();
  });
}
