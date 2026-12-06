// Demo data for guide screenshots. Only DEMO-* users and the DEMO-1 topic are touched – never real data.
// Usage: node --env-file=.env.local scripts/guide-demo.mjs seed|clean
import { neon } from "@neondatabase/serverless";
import bcrypt from "bcryptjs";

export const DEMO_PASSWORD = "Demo-Guide-2026";
export const DEMO_PASSWORD_NEW = "Demo-Guide-2026b";
const TOPIC = "DEMO-1";
const QUIZZES = ["DEMO-Q1", "DEMO-Q2"];

export async function clean(sql) {
  await sql`delete from attempts where user_id in (select id from users where code like 'DEMO-%') or quiz_id = any(${QUIZZES}::text[])`;
  await sql`delete from quiz_access where quiz_id = any(${QUIZZES}::text[]) or user_id in (select id from users where code like 'DEMO-%')`;
  await sql`delete from material_progress where material_id like 'DEMO-1-%' or user_id in (select id from users where code like 'DEMO-%')`;
  await sql`delete from topic_status where topic_id = ${TOPIC} or user_id in (select id from users where code like 'DEMO-%')`;
  await sql`delete from questions where quiz_id = any(${QUIZZES}::text[])`;
  await sql`delete from quizzes where id = any(${QUIZZES}::text[])`;
  await sql`delete from materials where topic_id = ${TOPIC}`;
  await sql`update topics set prerequisites = array_remove(prerequisites, ${TOPIC}) where ${TOPIC} = any(prerequisites)`;
  await sql`delete from topics where id = ${TOPIC}`;
  await sql`delete from user_status_history where user_id in (select id from users where code like 'DEMO-%')`;
  await sql`update user_status_history set changed_by = null where changed_by in (select id from users where code like 'DEMO-%')`;
  await sql`update attempts set reviewed_by = null where reviewed_by in (select id from users where code like 'DEMO-%')`;
  await sql`update quiz_access set unlocked_by = null where unlocked_by in (select id from users where code like 'DEMO-%')`;
  await sql`update topic_status set done_by = null where done_by in (select id from users where code like 'DEMO-%')`;
  await sql`update import_log set imported_by = null where imported_by in (select id from users where code like 'DEMO-%')`;
  await sql`update users set mentor_id = null where mentor_id in (select id from users where code like 'DEMO-%') and code not like 'DEMO-%'`;
  await sql`delete from users where code like 'DEMO-%' and role = 'trainee'`;
  await sql`delete from users where code like 'DEMO-%'`;
  await sql`delete from login_attempts where code like 'DEMO-%'`;
}

export async function seed(sql) {
  await clean(sql);
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  await sql`insert into topics (id, title, seq, phase, prerequisites, description, prove_brief, learn_days, prove_days, active, required_for_completion)
    values (${TOPIC}, 'Enterprise Structure', 1, 'Foundation', '{}',
      'How company code, plant, storage location, purchasing and sales organisations fit together in SAP S/4HANA Cloud Public Edition.',
      ${"You are the consultant for a stationery distributor opening a second warehouse.\n• Propose the enterprise structure (company code, plants, storage locations, purchasing organisation).\n• Explain how GST registration affects the design.\n• Show the assignment live in the SAP tenant."},
      5, 3, true, false)`;
  const mats = [
    ["M01", 1, "video", "1. Company code and plant", 8], ["M02", 2, "video", "2. Storage locations", 6], ["M03", 3, "video", "3. Purchasing and sales organisations", 9],
    ["M04", 4, "reading", "Source document – Enterprise structure", null], ["M05", 5, "quickref", "Enterprise structure quick reference", null],
  ].map(([k, seq, type, title, minutes]) => ({ id: `${TOPIC}-${k}`, topic_id: TOPIC, seq, type, title, minutes, url: `https://example.sharepoint.com/sites/training/demo-${k}` }));
  await sql`insert into materials (id, topic_id, seq, type, title, url, minutes, active)
    select r.id, r.topic_id, r.seq, r.type, r.title, r.url, r.minutes, true
    from jsonb_to_recordset(${JSON.stringify(mats)}::jsonb) as r(id text, topic_id text, seq int, type text, title text, url text, minutes int)`;
  await sql`insert into quizzes (id, topic_id, seq, title, covers, draw_basic, draw_advanced, time_limit_min, pass_pct, active) values
    ('DEMO-Q1', ${TOPIC}, 1, 'Enterprise Structure Quiz 1', 'Source document', 3, 1, 20, 60, true),
    ('DEMO-Q2', ${TOPIC}, 2, 'Enterprise Structure Quiz 2', 'Quick reference', 2, 0, null, 60, true)`;
  const opt = (...t) => t.map((text, i) => ({ key: "ABCDEF"[i], text }));
  const qs = [
    { id: "DEMO-Q1-01", quiz_id: "DEMO-Q1", level: "basic", type: "single", text: "Which unit is the smallest for which a complete set of accounts is drawn up?", options: opt("Plant", "Company code", "Storage location", "Sales organisation"), correct: ["B"], points: 2, justify: false, justify_points: 0 },
    { id: "DEMO-Q1-02", quiz_id: "DEMO-Q1", level: "basic", type: "multi", text: "Which of these are assigned directly to a company code? Select all that apply.", options: opt("Plant", "Sales organisation", "Storage location", "Distribution channel"), correct: ["A", "B"], points: 2, justify: false, justify_points: 0 },
    { id: "DEMO-Q1-03", quiz_id: "DEMO-Q1", level: "basic", type: "single", text: "Where is stock physically kept within a plant?", options: opt("Storage location", "Shipping point", "Company code"), correct: ["A"], points: 2, justify: false, justify_points: 0 },
    { id: "DEMO-Q1-04", quiz_id: "DEMO-Q1", level: "basic", type: "single", text: "Which unit negotiates purchase conditions with suppliers?", options: opt("Purchasing group", "Purchasing organisation", "Plant"), correct: ["B"], points: 2, justify: false, justify_points: 0 },
    { id: "DEMO-Q1-05", quiz_id: "DEMO-Q1", level: "advanced", type: "single", text: "A distributor opens a warehouse in another state. What is the minimum new organisational unit it needs?", options: opt("A new company code", "A new plant with storage location", "A new sales organisation", "A new client"), correct: ["B"], points: 3, justify: true, justify_points: 1, model_answer: "A plant under the same company code; GST needs a business place for the new state." },
    { id: "DEMO-Q2-01", quiz_id: "DEMO-Q2", level: "basic", type: "single", text: "Which unit is responsible for selling products?", options: opt("Sales organisation", "Plant", "Company code"), correct: ["A"], points: 2, justify: false, justify_points: 0 },
    { id: "DEMO-Q2-02", quiz_id: "DEMO-Q2", level: "basic", type: "single", text: "A storage location belongs to exactly one…", options: opt("Plant", "Company code", "Sales area"), correct: ["A"], points: 2, justify: false, justify_points: 0 },
  ];
  await sql`insert into questions (id, quiz_id, level, type, text, options, correct, points, justify, justify_points, model_answer, scoring_guide, status)
    select r.id, r.quiz_id, r.level, r.type, r.text, r.options, r.correct, r.points, r.justify, r.justify_points, r.model_answer, r.scoring_guide, 'active'
    from jsonb_to_recordset(${JSON.stringify(qs)}::jsonb) as r(id text, quiz_id text, level text, type text, text text, options jsonb, correct text[],
      points numeric, justify boolean, justify_points numeric, model_answer text, scoring_guide text)`;

  await sql`insert into users (code, name, role, password_hash, must_change_password) values ('DEMO-ADMIN', 'Demo Admin', 'admin', ${hash}, false)`;
  const [mentor] = await sql`insert into users (code, name, role, password_hash, must_change_password) values ('DEMO-MENTOR', 'Demo Mentor', 'mentor', ${hash}, false) returning id`;
  await sql`insert into users (code, name, role, mentor_id, password_hash, must_change_password, joined_on, program_start_date, planned_end_date, status) values
    ('DEMO-T1', 'Demo Trainee', 'trainee', ${mentor.id}, ${hash}, true, current_date - 10, current_date - 10, current_date + 16, 'on_track'),
    ('DEMO-T2', 'Demo Trainee Two', 'trainee', ${mentor.id}, ${hash}, false, current_date - 40, current_date - 40, current_date - 5, 'needs_support'),
    ('DEMO-T3', 'Demo Trainee Three', 'trainee', ${mentor.id}, ${hash}, false, current_date - 20, current_date - 20, current_date + 6, 'on_track')`;
  await sql`insert into topic_status (user_id, topic_id, status, started_at, learn_done_at)
    select id, ${TOPIC}, 'learn', now() - interval '9 days', null from users where code = 'DEMO-T2'
    union all select id, ${TOPIC}, 'prove', now() - interval '4 days', now() - interval '1 day' from users where code = 'DEMO-T3'`;
  await sql`insert into quiz_access (user_id, quiz_id, status, attempts_allowed, requested_at)
    select id, 'DEMO-Q1', 'requested', 0, now() - interval '2 hours' from users where code = 'DEMO-T3'`;
  await sql`insert into user_status_history (user_id, old_status, new_status, note, changed_by)
    select id, 'on_track', 'needs_support', 'Struggling with org assignments – extra doubt session booked', ${mentor.id} from users where code = 'DEMO-T2'`;
  await sql`update users set status_note = 'Struggling with org assignments – extra doubt session booked' where code = 'DEMO-T2'`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const sql = neon(process.env.DATABASE_URL);
  const cmd = process.argv[2];
  if (cmd === "seed") { await seed(sql); console.log("Demo data seeded (DEMO-* users, topic DEMO-1). Password:", DEMO_PASSWORD); }
  else if (cmd === "clean") { await clean(sql); console.log("Demo data removed."); }
  else console.log("Usage: guide-demo.mjs seed|clean");
}
