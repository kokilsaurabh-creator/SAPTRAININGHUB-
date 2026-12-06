import ExcelJS from "exceljs";
import { getCurrentUser, isStaff } from "@/lib/auth";
import { db, num } from "@/lib/db";
import { sweepExpired } from "@/lib/quiz";

export const dynamic = "force-dynamic";

const ist = (d: string | Date | null) => {
  if (!d) return null;
  // Shift to IST wall-clock so Excel shows Indian time.
  return new Date(new Date(d).getTime() + 330 * 60000);
};

export async function GET() {
  const u = await getCurrentUser();
  if (!u) return Response.json({ error: "Not signed in" }, { status: 401 });
  if (!isStaff(u) || u.must_change_password) return Response.json({ error: "Not allowed" }, { status: 403 });
  await sweepExpired();
  const sql = db();
  const trainees = await sql`select u.code, u.name, m.name as mentor, u.joined_on, u.program_start_date, u.planned_end_date, u.actual_end_date,
      u.status, u.status_note, u.active, (u.planned_end_date - (now() at time zone 'Asia/Kolkata')::date)::int as days_left
    from users u left join users m on m.id = u.mentor_id where u.role = 'trainee' order by u.code`;
  const [attempts, progress] = await Promise.all([
    sql`select u.code, u.name, t.id as topic_id, t.title as topic, q.id as quiz_id, q.title as quiz, a.started_at, a.submitted_at, a.status,
          a.learner_role, a.total_points, a.auto_points, a.max_points, r.name as reviewer, a.feedback,
          (a.status = 'graded' and a.id = (select g.id from attempts g where g.user_id = a.user_id and g.quiz_id = a.quiz_id and g.status = 'graded'
            order by g.submitted_at desc nulls last, g.started_at desc limit 1)) as counts
        from attempts a join users u on u.id = a.user_id join quizzes q on q.id = a.quiz_id join topics t on t.id = q.topic_id
        left join users r on r.id = a.reviewed_by order by u.code, t.seq, q.seq, a.started_at`,
    sql`select u.code, u.name, m.name as mentor, t.id as topic_id, t.title as topic, s.status, s.started_at, s.learn_done_at, s.done_at,
          d.name as done_by, s.mentor_note
        from topic_status s join users u on u.id = s.user_id join topics t on t.id = s.topic_id
        left join users m on m.id = u.mentor_id left join users d on d.id = s.done_by
        where u.role = 'trainee' order by u.code, t.seq`,
  ]);

  const wb = new ExcelJS.Workbook();
  wb.creator = "SAP Training Hub – Expound Technivo";
  wb.created = new Date();

  const attemptColumns = (who: string): Partial<ExcelJS.Column>[] => [
    { header: `${who} code`, key: "code", width: 14 },
    { header: "Name", key: "name", width: 24 },
    { header: "Topic", key: "topic", width: 34 },
    { header: "Quiz", key: "quiz", width: 40 },
    { header: "Started (IST)", key: "started", width: 18, style: { numFmt: "d mmm yyyy hh:mm" } },
    { header: "Submitted (IST)", key: "submitted", width: 18, style: { numFmt: "d mmm yyyy hh:mm" } },
    { header: "Status", key: "status", width: 12 },
    { header: "Counts", key: "counts", width: 8 },
    { header: "Score", key: "score", width: 9 },
    { header: "Max", key: "max", width: 8 },
    { header: "%", key: "pct", width: 8, style: { numFmt: "0.0" } },
    { header: "Reviewer", key: "reviewer", width: 20 },
    { header: "Feedback", key: "feedback", width: 50 },
  ];
  const s1 = wb.addWorksheet("Attempts", { views: [{ state: "frozen", ySplit: 1 }] });
  s1.columns = attemptColumns("Trainee");
  // Mentors' own attempts go to a separate sheet, for admins only.
  const sM = u.role === "admin" ? wb.addWorksheet("Mentor attempts", { views: [{ state: "frozen", ySplit: 1 }] }) : null;
  if (sM) sM.columns = attemptColumns("Mentor");
  for (const a of attempts) {
    const sheet = a.learner_role === "mentor" ? sM : s1;
    if (!sheet) continue;
    const graded = a.status === "graded";
    const score = graded ? num(a.total_points) : null;
    const max = num(a.max_points);
    sheet.addRow({
      code: a.code, name: a.name, topic: `${a.topic_id} ${a.topic}`, quiz: a.quiz,
      started: ist(a.started_at), submitted: ist(a.submitted_at),
      status: a.status === "in_progress" ? "In progress" : graded ? "Graded" : "Submitted",
      counts: a.counts ? "Yes" : "", score, max, pct: graded && max ? Math.round((score! / max) * 1000) / 10 : null,
      reviewer: a.reviewer, feedback: a.feedback,
    });
  }

  const s2 = wb.addWorksheet("Topic progress", { views: [{ state: "frozen", ySplit: 1 }] });
  s2.columns = [
    { header: "Trainee code", key: "code", width: 14 },
    { header: "Name", key: "name", width: 24 },
    { header: "Mentor", key: "mentor", width: 20 },
    { header: "Topic", key: "topic", width: 40 },
    { header: "Status", key: "status", width: 10 },
    { header: "Started", key: "started", width: 14, style: { numFmt: "d mmm yyyy" } },
    { header: "Learn done", key: "learn", width: 14, style: { numFmt: "d mmm yyyy" } },
    { header: "Done", key: "done", width: 14, style: { numFmt: "d mmm yyyy" } },
    { header: "Marked done by", key: "by", width: 20 },
    { header: "Mentor note", key: "note", width: 50 },
  ];
  for (const p of progress) {
    s2.addRow({
      code: p.code, name: p.name, mentor: p.mentor, topic: `${p.topic_id} ${p.topic}`,
      status: p.status === "learn" ? "Learn" : p.status === "prove" ? "Prove" : "Done",
      started: ist(p.started_at), learn: ist(p.learn_done_at), done: ist(p.done_at), by: p.done_by, note: p.mentor_note,
    });
  }
  const LABEL: Record<string, string> = { on_track: "On track", needs_support: "Needs support", on_hold: "On hold", extended: "Extended", completed: "Completed", exited: "Exited" };
  const s3 = wb.addWorksheet("Trainees", { views: [{ state: "frozen", ySplit: 1 }] });
  s3.columns = [
    { header: "Trainee code", key: "code", width: 14 },
    { header: "Name", key: "name", width: 24 },
    { header: "Mentor", key: "mentor", width: 20 },
    { header: "Programme start", key: "start", width: 16, style: { numFmt: "d mmm yyyy" } },
    { header: "Planned end", key: "planned", width: 14, style: { numFmt: "d mmm yyyy" } },
    { header: "Actual end", key: "actual", width: 14, style: { numFmt: "d mmm yyyy" } },
    { header: "Days left", key: "left", width: 10 },
    { header: "Late", key: "late", width: 7 },
    { header: "Status", key: "status", width: 15 },
    { header: "Status note", key: "note", width: 40 },
    { header: "Active login", key: "active", width: 12 },
  ];
  for (const t of trainees) {
    const closed = t.status === "completed" || t.status === "exited";
    const left = closed || t.days_left === null ? null : Number(t.days_left);
    s3.addRow({
      code: t.code, name: t.name, mentor: t.mentor, start: t.program_start_date, planned: t.planned_end_date, actual: t.actual_end_date,
      left, late: left !== null && left < 0 && t.status !== "on_hold" ? "Yes" : "", status: LABEL[t.status] ?? t.status, note: t.status_note,
      active: t.active ? "Yes" : "No",
    });
  }
  for (const s of [s1, s2, s3, ...(sM ? [sM] : [])]) {
    const h = s.getRow(1);
    h.font = { bold: true, color: { argb: "FFFFFFFF" } };
    h.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4F46E5" } };
    s.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: s.columnCount } };
  }

  const buf = await wb.xlsx.writeBuffer();
  const stamp = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  return new Response(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="SAP-Training-Hub-results-${stamp}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
