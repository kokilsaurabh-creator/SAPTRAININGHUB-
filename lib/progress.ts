import { db } from "./db";

export type TopicState = "locked" | "not_started" | "learn" | "prove" | "done";

export type PathTopic = {
  id: string; title: string; seq: number; phase: string | null; description: string | null; prove_brief: string | null;
  prerequisites: string[]; activePrereqs: { id: string; title: string; done: boolean }[];
  learn_days: number | null; prove_days: number | null;
  state: TopicState; started_at: string | null; learn_done_at: string | null; done_at: string | null; mentor_note: string | null;
  countable: number; countableDone: number; videos: number; videosDone: number; lastActivity: string | null;
};

export async function loadPath(userId: string): Promise<PathTopic[]> {
  const sql = db();
  const [topics, statuses, mats] = await Promise.all([
    sql`select id, title, seq, phase, description, prove_brief, prerequisites, learn_days, prove_days from topics where active order by seq, id`,
    sql`select topic_id, status, started_at, learn_done_at, done_at, mentor_note from topic_status where user_id = ${userId}`,
    sql`select m.topic_id, m.type, (mp.material_id is not null) as done, mp.done_at
        from materials m left join material_progress mp on mp.material_id = m.id and mp.user_id = ${userId}
        where m.active and m.url is not null`,
  ]);
  const st = new Map(statuses.map((s) => [s.topic_id as string, s]));
  const titles = new Map(topics.map((t) => [t.id as string, t.title as string]));
  return topics.map((t) => {
    const s = st.get(t.id);
    const activePrereqs = (t.prerequisites as string[])
      .filter((p) => titles.has(p))
      .map((p) => ({ id: p, title: titles.get(p)!, done: st.get(p)?.status === "done" }));
    const locked = activePrereqs.some((p) => !p.done);
    const ms = mats.filter((m) => m.topic_id === t.id);
    const vids = ms.filter((m) => m.type === "video");
    const doneDates = ms.filter((m) => m.done).map((m) => new Date(m.done_at).getTime());
    const last = Math.max(s ? new Date(s.started_at).getTime() : 0, ...doneDates, 0);
    return {
      id: t.id, title: t.title, seq: t.seq, phase: t.phase, description: t.description, prove_brief: t.prove_brief,
      prerequisites: t.prerequisites, activePrereqs, learn_days: t.learn_days, prove_days: t.prove_days,
      state: (s ? s.status : locked ? "locked" : "not_started") as TopicState,
      started_at: s?.started_at ?? null, learn_done_at: s?.learn_done_at ?? null, done_at: s?.done_at ?? null, mentor_note: s?.mentor_note ?? null,
      countable: ms.length, countableDone: ms.filter((m) => m.done).length,
      videos: vids.length, videosDone: vids.filter((m) => m.done).length,
      lastActivity: last ? new Date(last).toISOString() : null,
    };
  });
}

/** True when every active prerequisite of the topic is done for the user. */
export async function prereqsDone(userId: string, topicId: string) {
  const sql = db();
  const rows = await sql`
    select count(*)::int as missing from topics t, unnest(t.prerequisites) p
    join topics pt on pt.id = p and pt.active
    left join topic_status s on s.topic_id = p and s.user_id = ${userId} and s.status = 'done'
    where t.id = ${topicId} and s.topic_id is null`;
  return rows[0].missing === 0;
}
