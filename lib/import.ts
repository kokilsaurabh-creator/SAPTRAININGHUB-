import "server-only";
import ExcelJS from "exceljs";
import JSZip from "jszip";
import { db } from "./db";

export const HEADERS = ["QuestionID", "QuizID", "Level", "Type", "Question", "OptionA", "OptionB", "OptionC", "OptionD", "OptionE", "OptionF", "Correct", "Points", "Justify", "JustifyPoints", "ModelAnswer", "ScoringGuide", "Status"] as const;
const LETTERS = ["A", "B", "C", "D", "E", "F"];
export const MAX_BYTES = 5 * 1024 * 1024;

export type QRow = {
  id: string; quiz_id: string; level: "basic" | "advanced"; type: "single" | "multi" | "written"; text: string;
  options: { key: string; text: string }[]; correct: string[]; points: number; justify: boolean; justify_points: number;
  model_answer: string | null; scoring_guide: string | null; status: "active" | "retired";
};
export type Issue = { row?: number; msg: string };
export type Report = {
  errors: Issue[]; warnings: Issue[];
  totals: { active: number; retired: number; draft: number; skippedBlank: number; toRetire: number; newQuestions: number; updated: number };
  perQuiz: { quiz_id: string; title: string | null; basic: number; advanced: number; draw_basic: number; draw_advanced: number; active: boolean }[];
};

function cellText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    const o = v as unknown as Record<string, unknown>;
    if (Array.isArray(o.richText)) return (o.richText as { text: string }[]).map((r) => r.text).join("").trim();
    if ("result" in o) return o.result === undefined || o.result === null ? "" : cellText(o.result as ExcelJS.CellValue);
    if (typeof o.text === "string") return o.text.trim();
    if ("error" in o) return "";
  }
  return String(v).trim();
}

export async function parseAndCheck(buf: Buffer): Promise<{ report: Report; rows: QRow[] }> {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const rows: QRow[] = [];
  let wb: ExcelJS.Workbook;
  try {
    wb = await loadWorkbook(buf);
  } catch {
    return { rows, report: empty([{ msg: "Could not read the file. Save it in Excel as .xlsx (Excel Workbook) and upload again." }]) };
  }
  const ws = wb.getWorksheet("Questions");
  if (!ws) return { rows, report: empty([{ msg: 'Sheet "Questions" not found.' }]) };

  const header = ws.getRow(1);
  const col: Record<string, number> = {};
  for (let c = 1; c <= Math.max(header.cellCount, 30); c++) {
    const t = cellText(header.getCell(c).value);
    if (t) col[t.toLowerCase()] = c;
  }
  const missing = HEADERS.filter((h) => !col[h.toLowerCase()]);
  if (missing.length) return { rows, report: empty([{ row: 1, msg: `Missing header${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}` }]) };

  const seen = new Map<string, number>();
  let draft = 0, blank = 0;
  const draftIds: string[] = [];

  for (let r = 2; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const g = (h: (typeof HEADERS)[number]) => cellText(row.getCell(col[h.toLowerCase()]).value);
    const vals = HEADERS.map(g);
    if (vals.every((v) => v === "")) { blank++; continue; }
    const err = (msg: string) => errors.push({ row: r, msg });

    const id = g("QuestionID");
    if (!id) { err("QuestionID is empty."); continue; }
    if (seen.has(id)) { err(`Duplicate QuestionID ${id} (also on row ${seen.get(id)}).`); continue; }
    seen.set(id, r);

    const statusRaw = g("Status").toLowerCase();
    if (statusRaw === "draft") { draft++; draftIds.push(id); continue; }
    if (statusRaw !== "active" && statusRaw !== "retired") { err(`${id}: Status must be Active, Retired or Draft.`); continue; }

    const quiz = g("QuizID");
    const level = g("Level").toLowerCase();
    const type = g("Type").toLowerCase();
    const text = g("Question");
    const before = errors.length;
    if (!quiz) err(`${id}: QuizID is empty.`);
    if (level !== "basic" && level !== "advanced") err(`${id}: Level must be Basic or Advanced.`);
    if (type !== "single" && type !== "multi" && type !== "written") err(`${id}: Type must be Single, Multi or Written.`);
    if (!text) err(`${id}: Question is empty.`);
    const pointsRaw = g("Points");
    const points = Number(pointsRaw);
    if (!pointsRaw || !Number.isFinite(points) || points <= 0) err(`${id}: Points must be a number greater than 0.`);
    const options = LETTERS.map((k) => ({ key: k, text: g(`Option${k}` as (typeof HEADERS)[number]) })).filter((o) => o.text);
    const filled = new Set(options.map((o) => o.key));
    const correctRaw = g("Correct").toUpperCase();
    let correct = correctRaw.split(/[\s,;/]+/).filter(Boolean);
    if (correct.length === 1 && /^[A-F]{2,6}$/.test(correct[0])) correct = correct[0].split("");
    correct = [...new Set(correct)].sort();

    if (type === "single") {
      if (options.length < 2) err(`${id}: Single needs at least 2 options.`);
      if (correct.length !== 1 || !filled.has(correct[0])) err(`${id}: Single needs Correct = exactly one letter of a filled option.`);
    } else if (type === "multi") {
      if (options.length < 2) err(`${id}: Multi needs at least 2 options.`);
      if (!correct.length || correct.some((c) => !filled.has(c))) err(`${id}: Multi needs Correct = one or more letters of filled options (e.g. A,C).`);
    } else if (type === "written") {
      if (correctRaw) err(`${id}: Written questions must leave Correct empty.`);
    }

    const justifyRaw = g("Justify").toUpperCase();
    const justify = justifyRaw === "Y" || justifyRaw === "YES";
    if (justifyRaw && !["Y", "N", "YES", "NO"].includes(justifyRaw)) err(`${id}: Justify must be Y or N.`);
    const jpRaw = g("JustifyPoints");
    const jp = jpRaw ? Number(jpRaw) : 0;
    if (justify && (!jpRaw || !Number.isFinite(jp) || jp <= 0 || jp >= points)) err(`${id}: Justify = Y needs JustifyPoints greater than 0 and less than Points.`);

    const model = g("ModelAnswer") || null;
    if (errors.length > before) continue;
    if (type === "written" && !model) warnings.push({ row: r, msg: `${id}: Written question without ModelAnswer.` });

    rows.push({
      id, quiz_id: quiz, level: level as QRow["level"], type: type as QRow["type"], text,
      options: type === "written" ? [] : options, correct: type === "written" ? [] : correct,
      points, justify, justify_points: justify ? jp : 0, model_answer: model, scoring_guide: g("ScoringGuide") || null,
      status: statusRaw as QRow["status"],
    });
  }

  const sql = db();
  const [quizzes, existing] = await Promise.all([
    sql`select id, title, draw_basic, draw_advanced, active from quizzes order by topic_id, seq, id`,
    sql`select id, status from questions`,
  ]);
  const quizIds = new Set(quizzes.map((q) => q.id as string));
  for (const q of rows) if (!quizIds.has(q.quiz_id)) errors.push({ row: seen.get(q.id), msg: `${q.id}: QuizID ${q.quiz_id} is not in the database (add it under Admin → Quizzes).` });
  const valid = rows.filter((q) => quizIds.has(q.quiz_id));

  const keep = new Set(valid.map((q) => q.id));
  const toRetire = existing.filter((e) => e.status === "active" && !keep.has(e.id)).length;
  const existingIds = new Set(existing.map((e) => e.id as string));

  const perQuiz = quizzes.map((q) => {
    const act = valid.filter((x) => x.quiz_id === q.id && x.status === "active");
    return {
      quiz_id: q.id as string, title: q.title as string, active: q.active as boolean,
      basic: act.filter((x) => x.level === "basic").length, advanced: act.filter((x) => x.level === "advanced").length,
      draw_basic: q.draw_basic as number, draw_advanced: q.draw_advanced as number,
    };
  });
  for (const q of perQuiz) {
    if (!q.active) continue;
    for (const lvl of ["basic", "advanced"] as const) {
      const draw = lvl === "basic" ? q.draw_basic : q.draw_advanced;
      const pool = lvl === "basic" ? q.basic : q.advanced;
      if (draw <= 0) continue;
      const L = lvl === "basic" ? "Basic" : "Advanced";
      if (pool < draw) warnings.push({ msg: `${q.quiz_id} ${L}: ${pool} active questions, draws ${draw} – quiz will show as Not available.` });
      else if (pool < draw * 3) warnings.push({ msg: `${q.quiz_id} ${L}: ${pool} active questions for ${draw} drawn – small pool, papers will repeat.` });
      const pts = new Set(valid.filter((x) => x.quiz_id === q.quiz_id && x.level === lvl && x.status === "active").map((x) => x.points));
      if (pts.size > 1) warnings.push({ msg: `${q.quiz_id} ${L}: points differ (${[...pts].join(", ")}) – paper totals will vary.` });
    }
  }

  return {
    rows: valid,
    report: {
      errors, warnings, perQuiz,
      totals: {
        active: valid.filter((q) => q.status === "active").length,
        retired: valid.filter((q) => q.status === "retired").length,
        draft, skippedBlank: blank, toRetire,
        newQuestions: valid.filter((q) => !existingIds.has(q.id)).length,
        updated: valid.filter((q) => existingIds.has(q.id)).length,
      },
    },
  };
}

/** Some tools write sheet relationships with absolute targets ("/xl/comments/..."), which exceljs cannot resolve.
 *  Rewrite them to relative paths; if the file still fails, drop comment/drawing links (not needed for import). */
async function loadWorkbook(buf: Buffer): Promise<ExcelJS.Workbook> {
  const fixRels = async (dropComments: boolean) => {
    const zip = await JSZip.loadAsync(buf);
    for (const name of Object.keys(zip.files)) {
      if (!/^xl\/worksheets\/_rels\/[^/]+\.rels$/.test(name)) continue;
      let x = await zip.file(name)!.async("string");
      x = x.replace(/Target="\/xl\//g, 'Target="../');
      if (dropComments) x = x.replace(/<Relationship[^>]*(comments|vmlDrawing|threadedComment)[^>]*\/>/gi, "");
      zip.file(name, x);
    }
    return zip.generateAsync({ type: "nodebuffer" });
  };
  const attempts: (() => Promise<Buffer>)[] = [async () => buf, () => fixRels(false), () => fixRels(true)];
  let last: unknown;
  for (const get of attempts) {
    try {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load((await get()) as unknown as ExcelJS.Buffer);
      return wb;
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

function empty(errors: Issue[]): Report {
  return { errors, warnings: [], perQuiz: [], totals: { active: 0, retired: 0, draft: 0, skippedBlank: 0, toRetire: 0, newQuestions: 0, updated: 0 } };
}

export async function commitImport(rows: QRow[], userId: string, report: Report) {
  const sql = db();
  const keep = rows.map((r) => r.id);
  const summary = { ...report.totals, warnings: report.warnings.length, file_rows: rows.length };
  await sql.transaction([
    sql`insert into questions (id, quiz_id, level, type, text, options, correct, points, justify, justify_points, model_answer, scoring_guide, status, updated_at)
        select r.id, r.quiz_id, r.level, r.type, r.text, r.options, r.correct, r.points, r.justify, r.justify_points, r.model_answer, r.scoring_guide, r.status, now()
        from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) as r(id text, quiz_id text, level text, type text, text text, options jsonb,
          correct text[], points numeric, justify boolean, justify_points numeric, model_answer text, scoring_guide text, status text)
        on conflict (id) do update set quiz_id = excluded.quiz_id, level = excluded.level, type = excluded.type, text = excluded.text,
          options = excluded.options, correct = excluded.correct, points = excluded.points, justify = excluded.justify,
          justify_points = excluded.justify_points, model_answer = excluded.model_answer, scoring_guide = excluded.scoring_guide,
          status = excluded.status, updated_at = now()`,
    sql`update questions set status = 'retired', updated_at = now() where status = 'active' and not (id = any(${keep}::text[]))`,
    sql`insert into import_log (imported_by, summary) values (${userId}, ${JSON.stringify(summary)}::jsonb)`,
  ]);
}
