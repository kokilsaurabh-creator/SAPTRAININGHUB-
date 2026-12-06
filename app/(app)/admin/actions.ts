"use server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { ADMIN, requireAction } from "@/lib/auth";
import { act, UserError } from "@/lib/action";
import { bool, optInt, optStr, reqInt, required, str, url } from "@/lib/forms";
import { refresh } from "@/lib/revalidate";
import { requiredDays } from "@/lib/program";

async function programDates(fd: FormData) {
  const start = optStr(fd, "program_start_date");
  let planned = optStr(fd, "planned_end_date");
  if (start && !planned) {
    const d = new Date(start + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + (await requiredDays()));
    planned = d.toISOString().slice(0, 10);
  }
  if (start && planned && planned < start) throw new UserError("Planned end cannot be before the programme start.");
  return { start, planned };
}

const CODE_RE = /^[A-Z0-9][A-Z0-9._-]{1,29}$/;
const ROLES = ["admin", "mentor", "trainee"];

/* ---------- Users ---------- */

export async function createUser(fd: FormData) {
  return act(async () => {
    await requireAction(ADMIN);
    const code = required(str(fd, "code").toUpperCase(), "User code");
    if (!CODE_RE.test(code)) throw new UserError("User code: 2–30 letters, digits, dot, dash or underscore.");
    const name = required(str(fd, "name"), "Name");
    const role = str(fd, "role");
    if (!ROLES.includes(role)) throw new UserError("Choose a role.");
    const pw = str(fd, "password");
    if (pw.length < 8) throw new UserError("Temporary password must be at least 8 characters.");
    const mentor = optStr(fd, "mentor_id");
    const joined = optStr(fd, "joined_on");
    const sql = db();
    const exists = await sql`select 1 from users where code = ${code}`;
    if (exists.length) throw new UserError(`User code ${code} already exists.`);
    const hash = await bcrypt.hash(pw, 10);
    const p = await programDates(fd);
    await sql`insert into users (code, name, email, role, mentor_id, joined_on, password_hash, must_change_password, program_start_date, planned_end_date)
      values (${code}, ${name}, ${optStr(fd, "email")}, ${role}, ${mentor}, ${joined}, ${hash}, true, ${p.start}, ${p.planned})`;
    refresh();
    return `User ${code} added. Share the temporary password; they must change it at first login.`;
  });
}

export async function updateUser(id: string, fd: FormData) {
  return act(async () => {
    const me = await requireAction(ADMIN);
    const name = required(str(fd, "name"), "Name");
    const role = str(fd, "role");
    if (!ROLES.includes(role)) throw new UserError("Choose a role.");
    if (id === me.id && role !== "admin") throw new UserError("You cannot remove your own admin role.");
    const mentor = optStr(fd, "mentor_id");
    if (mentor === id) throw new UserError("A user cannot be their own mentor.");
    const p = await programDates(fd);
    await db()`update users set name = ${name}, email = ${optStr(fd, "email")}, role = ${role},
      mentor_id = ${mentor}, joined_on = ${optStr(fd, "joined_on")}, program_start_date = ${p.start}, planned_end_date = ${p.planned} where id = ${id}`;
    refresh();
  });
}

export async function resetPassword(id: string, fd: FormData) {
  return act(async () => {
    await requireAction(ADMIN);
    const pw = str(fd, "password");
    if (pw.length < 8) throw new UserError("Temporary password must be at least 8 characters.");
    const hash = await bcrypt.hash(pw, 10);
    const sql = db();
    const rows = await sql`update users set password_hash = ${hash}, must_change_password = true where id = ${id} returning code`;
    if (rows[0]) await sql`delete from login_attempts where code = ${rows[0].code}`;
    refresh();
    return "Password reset. The user must change it at next login.";
  });
}

export async function setUserActive(id: string, active: boolean) {
  return act(async () => {
    const me = await requireAction(ADMIN);
    if (id === me.id && !active) throw new UserError("You cannot deactivate yourself.");
    await db()`update users set active = ${active} where id = ${id}`;
    refresh();
  });
}

/* ---------- Topics ---------- */

export async function saveTopic(originalId: string | null, fd: FormData) {
  return act(async () => {
    await requireAction(ADMIN);
    const sql = db();
    const id = originalId ?? required(str(fd, "id"), "Topic id");
    if (!/^[A-Za-z0-9._-]{1,20}$/.test(id)) throw new UserError("Topic id: up to 20 letters, digits, dot, dash or underscore.");
    const title = required(str(fd, "title"), "Title");
    const seq = reqInt(fd, "seq", "Sequence");
    const prereqs = fd.getAll("prerequisites").map(String).filter(Boolean);
    if (prereqs.includes(id)) throw new UserError("A topic cannot be its own prerequisite.");
    if (prereqs.length) {
      const found = await sql`select id from topics where id = any(${prereqs}::text[])`;
      if (found.length !== prereqs.length) throw new UserError("Unknown prerequisite topic.");
    }
    const vals = {
      phase: optStr(fd, "phase"),
      description: optStr(fd, "description"),
      brief: (String(fd.get("prove_brief") ?? "").replace(/\r\n/g, "\n").trim() || null),
      learn: optInt(fd, "learn_days", "Learn days", 1),
      prove: optInt(fd, "prove_days", "Prove days", 1),
      active: bool(fd, "active"),
      required: bool(fd, "required_for_completion"),
    };
    if (originalId) {
      await sql`update topics set title = ${title}, seq = ${seq}, phase = ${vals.phase}, prerequisites = ${prereqs}::text[],
        description = ${vals.description}, prove_brief = ${vals.brief}, learn_days = ${vals.learn}, prove_days = ${vals.prove}, active = ${vals.active},
        required_for_completion = ${vals.required} where id = ${originalId}`;
    } else {
      const exists = await sql`select 1 from topics where id = ${id}`;
      if (exists.length) throw new UserError(`Topic ${id} already exists.`);
      await sql`insert into topics (id, title, seq, phase, prerequisites, description, prove_brief, learn_days, prove_days, active, required_for_completion)
        values (${id}, ${title}, ${seq}, ${vals.phase}, ${prereqs}::text[], ${vals.description}, ${vals.brief}, ${vals.learn}, ${vals.prove}, ${vals.active}, ${vals.required})`;
    }
    refresh();
    return originalId ? "Topic saved." : `Topic ${id} added.`;
  });
}

/* ---------- Materials ---------- */

const TYPES = ["video", "reading", "quickref", "link"];

export async function saveMaterial(topicId: string, materialId: string | null, fd: FormData) {
  return act(async () => {
    await requireAction(ADMIN);
    const sql = db();
    const type = str(fd, "type");
    if (!TYPES.includes(type)) throw new UserError("Choose a type.");
    const title = required(str(fd, "title"), "Title");
    const link = url(optStr(fd, "url"));
    const minutes = optInt(fd, "minutes", "Minutes", 1);
    if (materialId) {
      await sql`update materials set type = ${type}, title = ${title}, url = ${link}, minutes = ${minutes}, active = ${bool(fd, "active")}
        where id = ${materialId} and topic_id = ${topicId}`;
    } else {
      const ids = await sql`select id, seq from materials where topic_id = ${topicId}`;
      let n = ids.length + 1;
      const taken = new Set(ids.map((r) => r.id));
      let id = `${topicId}-M${String(n).padStart(2, "0")}`;
      while (taken.has(id)) id = `${topicId}-M${String(++n).padStart(2, "0")}`;
      const seq = ids.reduce((m, r) => Math.max(m, r.seq), 0) + 1;
      await sql`insert into materials (id, topic_id, seq, type, title, url, minutes, active)
        values (${id}, ${topicId}, ${seq}, ${type}, ${title}, ${link}, ${minutes}, true)`;
    }
    refresh();
    return materialId ? "Material saved." : "Material added.";
  });
}

export async function moveMaterial(materialId: string, dir: -1 | 1) {
  return act(async () => {
    await requireAction(ADMIN);
    const sql = db();
    const [m] = await sql`select topic_id from materials where id = ${materialId}`;
    if (!m) throw new UserError("Material not found.");
    const list = await sql`select id from materials where topic_id = ${m.topic_id} order by seq, id`;
    const ids = list.map((r) => r.id as string);
    const i = ids.indexOf(materialId);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    const rows = ids.map((id, k) => ({ id, seq: k + 1 }));
    await sql`update materials m set seq = r.seq from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) as r(id text, seq int) where m.id = r.id`;
    refresh();
  });
}

export async function setMaterialActive(materialId: string, active: boolean) {
  return act(async () => {
    await requireAction(ADMIN);
    await db()`update materials set active = ${active} where id = ${materialId}`;
    refresh();
  });
}

/* ---------- Quizzes ---------- */

export async function saveQuiz(originalId: string | null, fd: FormData) {
  return act(async () => {
    await requireAction(ADMIN);
    const sql = db();
    const id = originalId ?? required(str(fd, "id"), "Quiz id").toUpperCase();
    if (!/^[A-Z0-9._-]{1,20}$/.test(id)) throw new UserError("Quiz id: up to 20 letters, digits, dot, dash or underscore.");
    const topic = required(str(fd, "topic_id"), "Topic");
    const title = required(str(fd, "title"), "Title");
    const seq = reqInt(fd, "seq", "Sequence");
    const db_ = reqInt(fd, "draw_basic", "Draw basic");
    const da = reqInt(fd, "draw_advanced", "Draw advanced");
    if (db_ + da === 0) throw new UserError("Draw at least one question.");
    const limit = optInt(fd, "time_limit_min", "Time limit", 1);
    const passRaw = str(fd, "pass_pct");
    const pass = passRaw ? Number(passRaw) : null;
    if (pass !== null && (!Number.isFinite(pass) || pass < 0 || pass > 100)) throw new UserError("Pass % must be between 0 and 100.");
    const covers = optStr(fd, "covers");
    const active = bool(fd, "active");
    if (originalId) {
      await sql`update quizzes set topic_id = ${topic}, seq = ${seq}, title = ${title}, covers = ${covers}, draw_basic = ${db_},
        draw_advanced = ${da}, time_limit_min = ${limit}, pass_pct = ${pass}, active = ${active} where id = ${originalId}`;
    } else {
      const exists = await sql`select 1 from quizzes where id = ${id}`;
      if (exists.length) throw new UserError(`Quiz ${id} already exists.`);
      await sql`insert into quizzes (id, topic_id, seq, title, covers, draw_basic, draw_advanced, time_limit_min, pass_pct, active)
        values (${id}, ${topic}, ${seq}, ${title}, ${covers}, ${db_}, ${da}, ${limit}, ${pass}, ${active})`;
    }
    refresh();
    return originalId ? "Quiz saved." : `Quiz ${id} added.`;
  });
}
