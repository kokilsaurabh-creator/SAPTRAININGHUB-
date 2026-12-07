// Seeds demo data, captures guide screenshots as each demo role, then removes the demo data.
// Needs the app running (npm run dev or npm start) and Playwright with Chromium:
//   npm i -D playwright && npx playwright install chromium   (once)
//   npm run guide:screens            (GUIDE_BASE_URL defaults to http://localhost:3000)
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { neon } from "@neondatabase/serverless";
import { seed, clean, DEMO_PASSWORD, DEMO_PASSWORD_NEW } from "./guide-demo.mjs";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch {
  console.error("Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium");
  process.exit(1);
}

const BASE = process.env.GUIDE_BASE_URL || "http://localhost:3000";
// GUIDE_OUT / GUIDE_SCALE let you capture sharper copies elsewhere (e.g. for a printed brochure).
const OUT = process.env.GUIDE_OUT || path.join(process.cwd(), "public", "guide");
const SCALE = Number(process.env.GUIDE_SCALE || 1);
const sql = neon(process.env.DATABASE_URL);
const VIEW = { width: 1280, height: 800 };
let n = 0;

async function shot(target, name, opts = {}) {
  const file = path.join(OUT, `${name}.png`);
  await target.screenshot({ path: file, ...opts });
  n++;
  console.log("  ✓", name);
}

async function login(browser, code, password) {
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: SCALE });
  const p = await ctx.newPage();
  await p.goto(`${BASE}/login`);
  await p.fill("#code", code);
  await p.fill("#password", password);
  await p.click('button:has-text("Sign in")');
  await p.waitForURL((u) => !u.pathname.startsWith("/login"));
  return p;
}

async function settle(p) {
  await p.waitForLoadState("networkidle");
  await p.waitForTimeout(400);
}

async function run() {
  await mkdir(OUT, { recursive: true });
  console.log("Seeding demo data…");
  await seed(sql);
  const browser = await chromium.launch();
  try {
    /* ---------- Trainee: sign in, password, welcome ---------- */
    console.log("Trainee");
    const lp = await (await browser.newContext({ viewport: VIEW, deviceScaleFactor: SCALE })).newPage();
    await lp.goto(`${BASE}/login`); await settle(lp);
    await shot(lp, "t-login");
    await lp.close();

    const t = await login(browser, "DEMO-T1", DEMO_PASSWORD);
    await t.waitForURL(/\/account/); await settle(t);
    await shot(t, "t-password");
    await t.fill('input[name="current"]', DEMO_PASSWORD);
    await t.fill('input[name="next"]', DEMO_PASSWORD_NEW);
    await t.fill('input[name="confirm"]', DEMO_PASSWORD_NEW);
    await t.click('button:has-text("Change password")');
    await t.waitForURL(/\/learn/); await settle(t);
    await shot(t, "t-welcome");

    /* ---------- Trainee: topic, Learn ---------- */
    await t.goto(`${BASE}/learn/DEMO-1`); await settle(t);
    await shot(t, "t-topic-start");
    await t.locator('button:has-text("Start topic")').first().click();
    await t.waitForSelector('text=Prove brief'); await settle(t);
    await shot(t.locator('section:has(h2:text-is("Prove brief"))'), "t-prove-brief");
    const learn = t.locator('section:has(h2:text-is("Learn"))');
    await shot(learn, "t-learn-list");
    const takeaways = ["Company code is the legal entity; plants sit under it.", "Each storage location belongs to one plant only.", "Purchasing org buys, sales org sells – both link to company code."];
    for (let i = 0; i < 3; i++) {
      await t.locator('button:has-text("Mark as done")').first().click();
      const input = t.locator('input[placeholder^="One-line takeaway"]');
      await input.fill(takeaways[i]);
      if (i === 0) await shot(t.locator("li", { has: input }), "t-takeaway");
      await t.locator('button:text-is("Save")').click();
      await input.waitFor({ state: "detached", timeout: 30000 });
      await t.waitForSelector(`text=/Videos · ${i + 1}\\/3 done/i`, { timeout: 30000 });
    }
    await settle(t);
    await shot(t.locator('div.card:has-text("What to do now")'), "t-finish-learn");
    await t.locator('button:has-text("Finish Learn")').first().click();
    await t.waitForSelector("#prove >> text=Request quiz"); await settle(t);
    await shot(t.locator("#prove"), "t-request-quiz");
    await t.locator('#prove button:has-text("Request quiz")').first().click();
    await t.waitForSelector("#prove >> text=Waiting for mentor"); await settle(t);
    await shot(t.locator("#prove"), "t-waiting");
    await t.goto(`${BASE}/learn`); await settle(t);
    await shot(t, "t-dashboard");
    await shot(t.locator('div:has(> span:text-is("Your programme"))'), "t-course-dates");

    /* ---------- Mentor: overview, unlock ---------- */
    console.log("Mentor");
    const m = await login(browser, "DEMO-MENTOR", DEMO_PASSWORD);
    await m.goto(`${BASE}/mentor?mine=1`); await settle(m);
    await shot(m, "m-overview");
    await shot(m.locator('section:has(h2:text-is("Quiz requests"))'), "m-requests");
    await shot(m.locator("table").last(), "m-late");
    await m.locator('section:has(h2:text-is("Quiz requests")) tr:has-text("DEMO-T1") button:has-text("Unlock")').click();
    await m.waitForSelector('section:has(h2:text-is("Quiz requests")) tr:has-text("DEMO-T1")', { state: "detached", timeout: 30000 });

    /* ---------- Trainee: take the quiz ---------- */
    console.log("Trainee quiz");
    await t.goto(`${BASE}/learn/DEMO-1#prove`); await settle(t);
    await t.locator('#prove button:has-text("Start")').first().click();
    await t.waitForSelector('div[role="dialog"]'); await t.waitForTimeout(300);
    await shot(t, "t-start-dialog");
    await t.locator('div[role="dialog"] button:has-text("Start quiz")').click();
    await t.waitForURL(/\/quiz\//); await settle(t);
    const pick = async () => {
      await t.waitForSelector("main label:has(input), main textarea");
      const opt = t.locator("main label:has(input)");
      if (await opt.count()) await opt.first().click();
      else await t.locator("main textarea").first().fill("Company code is the legal entity; plants are assigned to it and storage locations sit under each plant.");
      await t.waitForTimeout(900);
    };
    await pick();
    await shot(t, "t-quiz-runner");
    const grid = t.locator("main aside.card .grid button");
    const total = await grid.count();
    for (let i = 1; i < total; i++) { await grid.nth(i).click(); await t.waitForTimeout(200); await pick(); }
    await grid.nth(total - 1).click(); await t.waitForTimeout(300);
    await shot(t.locator("div.card:has(label:has-text('Why?'))"), "t-why-box");
    await t.locator('button:text-is("Submit")').first().click();
    await t.waitForSelector('div[role="dialog"]:has-text("Reasons still needed")'); await t.waitForTimeout(300);
    await shot(t, "t-submit-blocked");
    await t.locator('div[role="dialog"] button:has-text("Go to question")').click();
    await t.fill('input[placeholder="Give your reason"]', "A plant can belong to the same company code; GST needs a new business place.");
    await t.waitForTimeout(1500);
    await t.locator('button:text-is("Submit")').first().click();
    await t.waitForSelector('div[role="dialog"]:has-text("Submit your answers?")'); await t.waitForTimeout(300);
    await shot(t, "t-submit-confirm");
    await t.locator('div[role="dialog"] button:text-is("Submit")').click();
    await t.waitForSelector("text=your mentor will share the result"); await settle(t);
    await shot(t, "t-submitted");

    /* ---------- Mentor: review, finalise ---------- */
    console.log("Mentor review");
    await m.goto(`${BASE}/mentor?mine=1`); await settle(m);
    await m.locator('section:has(h2:has-text("Attempts to review")) a:has-text("Review")').first().click();
    await m.waitForURL(/\/mentor\/review\//); await settle(m);
    await m.locator('input[type="number"]').first().fill("1");
    await m.locator("textarea").last().fill("Good grasp of the basics. Revise how GST registration drives the plant and business place set-up.");
    await m.locator(".card").filter({ hasText: "Trainee reason" }).first().scrollIntoViewIfNeeded();
    await shot(m, "m-review");
    await shot(m.locator('div.card:has(label:has-text("Feedback for the trainee"))'), "m-finalise");
    await m.locator('button:has-text("Finalise")').click();
    await m.locator('div[role="dialog"] button:has-text("Finalise")').click();
    await m.waitForSelector("text=Finalised"); await settle(m);

    await t.goto(`${BASE}/results`); await settle(t);
    await shot(t, "t-results");

    /* ---------- Mentor: trainee detail ---------- */
    const [{ id: t1 }] = await sql`select id from users where code = 'DEMO-T1'`;
    await m.goto(`${BASE}/mentor/trainees/${t1}`); await settle(m);
    await shot(m.locator('section:has(h2:text-is("Quiz access"))'), "m-quiz-access");
    await shot(m.locator('section:has(h2:text-is("Topics"))'), "m-topics");
    const [{ id: t2 }] = await sql`select id from users where code = 'DEMO-T2'`;
    await m.goto(`${BASE}/mentor/trainees/${t2}`); await settle(m);
    await shot(m.locator('section:has(h2:text-is("Programme"))'), "m-programme");

    /* ---------- Admin ---------- */
    console.log("Admin");
    const a = await login(browser, "DEMO-ADMIN", DEMO_PASSWORD);
    await a.goto(`${BASE}/admin/users`); await settle(a);
    await a.locator('summary:has-text("Add user")').click();
    await a.fill('details[open] input[name="code"]', "EXP-T07");
    await a.locator('details[open] input[name="name"]').first().fill("New Trainee");
    await a.locator('details[open] input[name="program_start_date"]').first().fill(new Date().toISOString().slice(0, 10));
    await a.locator('details[open] input[name="program_start_date"]').first().dispatchEvent("change");
    await a.waitForTimeout(300);
    await shot(a.locator("details[open]").first(), "a-users");
    await a.goto(`${BASE}/admin/content/DEMO-1`); await settle(a);
    await a.locator('h2:text-is("Material")').scrollIntoViewIfNeeded();
    await shot(a.locator('div.card.divide-y'), "a-content");
    await a.goto(`${BASE}/admin/quizzes`); await settle(a);
    await shot(a, "a-quizzes");
    await a.goto(`${BASE}/admin/import`); await settle(a);
    await shot(a.locator("div.card").first(), "a-import");
  } finally {
    await browser.close();
    console.log("Removing demo data…");
    await clean(sql);
  }
  console.log(`Done: ${n} screenshots in ${OUT}`);
}

run().catch(async (e) => {
  console.error(e);
  try { await clean(sql); } catch {}
  process.exit(1);
});
