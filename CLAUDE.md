# SCM Academy – Build Brief

Training and quiz app for Expound Technivo's SCM Training Program. Owner: Saurabh Kokil (heads the MM COE). Status: v1 to be built. Decisions below are final unless Saurabh changes them; do not re-propose rejected options.

## 1. What the app is for

Expound trains freshers (0–1 year) to become SAP S/4HANA Cloud Public Edition supply chain consultants (MM and SD). Trainees join at any time, not in batches, and move through topics at their own pace. Trainers (Saurabh and seniors) have little time: they clarify concepts, take doubt sessions and evaluate.

Each topic has two segments:

- **Learn**: watch videos, read source PDFs and quick references (all on SharePoint), practise in the SAP tenant, write notes.
- **Prove**: quizzes, then a presentation in a Wednesday or Friday slot where a senior plays the client. The mentor marks the topic done after the presentation.

The app replaces MS Forms quizzes, the quiz link register and manual tracking in SharePoint Lists. Fixed Forms quizzes leak between trainees who start at different times; the app fixes this with **random draws from a larger reviewed pool**.

The app is built in **segments**. v1 = Training (Learn and Prove). Later segment = Performance of existing team members (not in v1; leave a disabled "Performance – coming soon" item in the staff navigation).

## 2. Working rules for this build

- Build fast, in the milestone order in section 12. Ask only when blocked on a decision that is Saurabh's to make.
- Keep it simple and low-maintenance: no extra services, queues or background workers. Add a dependency only when it clearly saves work.
- Indian context: dates as `6 Dec 2026`, times in IST (`Asia/Kolkata`), English (India) spelling.
- Never send answer keys, model answers or scoring guides to a trainee's browser (see section 10).

## 3. Stack and hosting (decided)

| Part | Choice |
|---|---|
| Framework | Next.js 15 (App Router, TypeScript, Server Components + Server Actions). Stay on 15.x |
| Styling | Tailwind CSS v4 |
| Database | Neon (hosted PostgreSQL) via `@neondatabase/serverless` (HTTP driver, tagged-template SQL, no ORM) |
| Hosting | Vercel **Pro** (Hobby plan forbids commercial use) |
| Auth | Own login: user code + password (bcryptjs), session = signed JWT (jose, HS256) in an httpOnly cookie, 7 days |
| Excel import | exceljs (server side) |
| Videos and documents | Stay on SharePoint. The app stores the SharePoint **share link** and opens it in a new tab. No video storage in the app |

Rejected, with reasons (do not revisit):

- Microsoft sign-in / Graph / SPFx / Power Apps: needs M365 admin approval, which IT will not give.
- SharePoint Lists or Excel as the database: no safe concurrent writes, file locks, needs Microsoft credentials.
- Self-managed PostgreSQL or SQLite file: maintenance, and Vercel has no persistent disk.
- Embedding SharePoint videos: playback needs the viewer's M365 session inside an iframe, which browsers block.

Environment variables: `DATABASE_URL` (Neon pooled connection string), `SESSION_SECRET` (32+ random characters).

## 4. Roles

| Role | Can do |
|---|---|
| `trainee` | See own path, open material, mark material done, finish Learn, request quizzes, take quizzes, see own results once released |
| `mentor` | Everything on all trainees: unlock quizzes and grant retakes, review and finalise attempts, mark Learn/topic done, view progress, export results. Also learns with the same login ("My learning": `/learn`, quizzes, `/results`), with admins as their approver |
| `admin` | Mentor rights + manage users, topics, materials, quizzes, import questions |

All staff see all trainees (small team). `users.mentor_id` gives a "My trainees" filter.

Mentors as learners (no extra account; every mentor can learn):

- Sidebar group "My learning" (My learning → `/learn`, My results → `/results`) for mentors. Same learner screens as trainees; topic locks and quiz order apply; course dates (programme start/end, status, late) do not.
- Approver = admins only. For a mentor's quiz requests, unlocks, retakes, Move to Prove / mark done, review and Finalise, only an admin can act; a mentor can never act on their own or another mentor's learning (checked in every mentor action and on the review and learner detail pages).
- `attempts.learner_role` (`trainee|mentor`, migration `db/migrations-003-mentor-learners.sql`, folded into `schema.sql`) is set on Start from the user's role. Trainee lists, late flags, the mentor overview tiles/tables and the Attempts export sheet show trainees only. Admins see a "Mentors" section on `/mentor` (mentor requests, mentor attempts to finalise, mentor progress with a link to `/mentor/trainees/[id]`, which hides the programme card for mentors) and a "Mentor attempts" export sheet. Mentor attempts never appear on trainee screens.

## 5. Who owns which data

| Data | Edited in | Notes |
|---|---|---|
| Topics, materials (SharePoint links), quiz settings | **Admin panel** | Seeded once by `db/seed.sql`; after that only the admin panel changes them |
| Questions and answer keys | **Excel upload** (`SCM_Question_Bank.xlsx`, sheet `Questions`) | Excel is the master for questions. Never edit questions in the app in v1 |
| Users | Admin panel | |
| Progress, attempts, scores | The app | |

One owner per data type, so an upload never overwrites admin edits.

## 6. Database

`db/schema.sql` is the schema (run once in the Neon SQL Editor), then `db/seed.sql` (topics, materials, quizzes). Key points:

- `questions.options` = `[{ "key": "A", "text": "…" }]`; `correct` = `text[]`; `level` in `basic|advanced`; `type` in `single|multi|written`; `status` in `active|retired`.
- `attempt_items.snapshot` holds a copy of each drawn question (text, options, correct, points, justify, justify_points, model answer, scoring guide). Marking and review always use the snapshot, never the live question.
- `attempts_one_open` unique index: at most one in-progress attempt per trainee per quiz.
- Use `jsonb_to_recordset(${JSON.stringify(rows)}::jsonb)` for bulk upserts and `sql.transaction([...])` where several writes must succeed together. Cast arrays in `any(${ids}::text[])`.
- Never delete topics, materials, quizzes or questions that have history; deactivate (`active = false`) or retire instead.
- Programme fields (migration `db/migrations-002-program.sql`, also folded into `schema.sql`): `users.program_start_date`, `planned_end_date`, `actual_end_date`, `status` (`on_track|needs_support|on_hold|extended|completed|exited`, default `on_track`), `status_note`; `topics.required_for_completion` (seeded true for 1.1, 2.1, 2.2); table `user_status_history` (changed_at, old/new status, paused_days, note, changed_by). Always qualify `status` in SQL that joins `users`.

First admin: `npm run create-admin -- <CODE> "<Name>" <password>` (write `scripts/create-admin.mjs`: upserts an admin with `must_change_password = false`; loads `.env.local` via `node --env-file`).

## 7. Learning path rules

- Topics are listed by `seq`. A topic is **locked** until every topic in its `prerequisites` has status `done` for that trainee (ignore prerequisites that point to inactive topics).
- Path: Week 1 (0.1) and Org Structure (1.1) have no prerequisites; Product Master (2.1) and Business Partner (2.2) need 1.1; later topics need their listed topics. Apart from that, the trainee chooses the order.
- Trainee clicks **Start topic** → `topic_status` row `learn`, `started_at = now()`.
- Material: **Open** opens the SharePoint link in a new tab. **Mark as done** records `material_progress`. For videos a one-line takeaway (min 15 characters) is required; for other types it is optional. Allow undo. A material with no URL shows "Coming soon" and does not count.
- **Finish Learn** is enabled when all active videos with a URL are done → status `prove`, `learn_done_at`. Mentors can also move a trainee to Prove.
- Prove shows the topic's active quizzes and a note: "Present this topic in the next Wednesday or Friday slot. Your mentor marks the topic complete after your presentation."
- Mentor marks the topic **done** (`done_at`, `done_by`, optional note). This unlocks dependent topics.
- Target days: flag a trainee on the mentor screens when days in Learn > `learn_days` or days in Prove > `prove_days` (working days are not needed in v1; calendar days are fine).

## 7a. Programme dates and status (per trainee)

- Admin → Users sets the programme start. Planned end is proposed as start + sum(`learn_days + prove_days`) of active required topics (calendar days) and stays editable.
- When the last active required topic is marked done, `actual_end_date` = today (IST) and status = `completed` (logged in history, "System"/the mentor as changer).
- Staff change status on the trainee detail page; every change is logged in `user_status_history`. Leaving `on_hold` adds the paused calendar days (since the last change to `on_hold`) to `planned_end_date`. `completed`/`exited` stamp `actual_end_date`; other statuses clear it.
- Days left = planned end − today (IST). **Late** = days left < 0 and status not `on_hold`, `completed` or `exited`. Shown on the mentor overview (trainee table and "Running late" tile), the trainee detail, the trainee dashboard and Admin → Users.

## 8. Quiz rules

Access (replaces the quiz link register):

1. In Prove, the trainee clicks **Request quiz** → `quiz_access.status = requested`.
2. Mentor clicks **Unlock** → `status = unlocked`, `attempts_allowed += 1`.
3. Trainee can start when `attempts_used < attempts_allowed` and there is no open attempt. Retake = mentor grants a retake for that quiz (Unlock again, after remediation). Each retake draws a fresh paper. A mentor can grant one retake per quiz; a second retake needs an admin.
4. Quiz order: within a topic (by `seq`), a trainee can request quiz N only after quiz N-1 has been submitted (status `submitted` or `graded`); until then it shows "Locked – opens after you submit …". Staff can unlock any quiz out of order.
5. A quiz is shown as "Not available yet" if inactive or if its active pool has fewer questions per level than it draws.

Drawing (on Start):

- Pick `draw_basic` random active `basic` questions and `draw_advanced` random active `advanced` questions (`order by random()`); basic section first, then advanced; random order within each section. Options keep their A–F order.
- Insert the attempt and its items (with snapshots) in one transaction; generate the attempt id in code (`crypto.randomUUID()`).
- `deadline_at = now() + time_limit_min` when a limit is set; otherwise null. `max_points` = sum of drawn points.

Taking:

- One question per screen, a navigator grid showing answered and unanswered, Previous/Next, autosave on every change (debounce text), a visible countdown when timed, and a custom confirm dialog on Submit (never `window.confirm`).
- Single = radio; Multi = checkboxes ("Select all that apply"); Written = textarea; questions with `justify` add a one-line "Why?" box (max 200 characters).
- The "Why?" box is **required** (min 10 characters). The navigator marks a question unfinished until it is answered and, where present, its reason is filled. Submit is blocked (client and server) while any reason is missing; only the timer's automatic submit at zero and `sweepExpired()` bypass this.
- Server rejects saves after `deadline_at + 60 s`. At zero the client submits. Any in-progress attempt past `deadline_at + 2 min` is submitted automatically by a `sweepExpired()` call on page loads of trainee and mentor screens (no cron).
- Copy/paste is not blocked; the rules (no AI for answers) are shown on the start screen.

Marking:

- Single and Multi: choice marks = `points − (justify ? justify_points : 0)`; full marks only on an exact match of the selected set (all-or-nothing), else 0.
- Written: marked by the mentor (0 to `points`, steps of 0.5).
- Justify box: marked by the mentor (0 to `justify_points`). Model reasons stay hidden from trainees.
- On submit: auto-mark, `status = submitted`.
- Results are **not shown automatically**: the trainee sees "Submitted – your mentor will share the result" until a mentor **finalises** the attempt (`status = graded`, `total_points`, `reviewed_by`, `reviewed_at`, optional feedback). An attempt with only choice questions still needs one click on Finalise.
- After grading the trainee sees total score, max, percentage and mentor feedback only. Never correct answers or per-question marks (answers are discussed in the doubt session after the final attempt).
- `pass_pct` is stored but not shown to trainees (pass marks not decided).
- Mentors taking quizzes follow the same rules (random draw, timer, Why box required, results only after Finalise, one retake then another admin action); only admins approve them (section 4).
- Retakes: for each trainee and quiz, the **latest graded attempt counts** (shown as "Counts" to staff, in the trainee's results and in the export). All attempts stay visible to staff.

## 9. Question import (Admin → Import questions)

File: `SCM_Question_Bank.xlsx`, sheet `Questions`, headers in row 1, exactly:

`QuestionID | QuizID | Level | Type | Question | OptionA | OptionB | OptionC | OptionD | OptionE | OptionF | Correct | Points | Justify | JustifyPoints | ModelAnswer | ScoringGuide | Status`

Flow: upload → **Check** shows a report (errors, warnings, counts per quiz and level) → **Import** (only when there are no errors) commits in one transaction and writes `import_log`.

Rules:

- Read cell text robustly (rich text, numbers, formula results). Trim everything. Skip fully blank rows. Report errors with sheet row numbers.
- `Status`: `Active` → imported active; `Retired` → imported retired; `Draft` → ignored (not written).
- Active questions in the database that are not in the file (or are Draft in the file) become `retired`. Show the count before import.
- Errors: missing header; duplicate QuestionID; QuizID not in the database; Level not Basic/Advanced; Type not Single/Multi/Written; empty Question; Points not > 0; Single with fewer than 2 options or Correct not exactly one letter of a filled option; Multi with Correct not one or more letters of filled options; Written with Correct filled; Justify = Y with JustifyPoints missing or ≥ Points; Status invalid.
- Warnings: Written without ModelAnswer; for each active quiz and level, active pool < draw count ("quiz will show as Not available"), pool < 3 × draw ("small pool – papers will repeat"); points not uniform within one quiz and level ("paper totals will vary").

## 10. Security checklist

- Every server action and route checks the session and role itself (middleware only redirects unauthenticated users to `/login`). Trainee actions also check that the attempt or record belongs to them.
- Trainee-facing queries strip `correct`, `model_answer`, `scoring_guide` and per-item marks. Build the trainee question payload from an explicit field list, never by spreading the snapshot.
- Passwords: bcrypt (cost 10). New users get a temporary password and must change it at first login (`must_change_password`). Admin can reset a password (sets the flag again) and deactivate a user (blocks login at once, because the session user is re-read from the database on each request).
- Basic login throttling: after 5 failed attempts for a code, refuse for 10 minutes (table `login_attempts`).
- Excel upload limit 5 MB; parse on the server only.

## 11. Screens

Look: professional SaaS. Left sidebar (deep ink), light canvas, white cards, one accent colour (indigo), status colours (emerald done, amber pending, rose late). Inter font. Clear empty states. Works on a laptop first and is usable on a phone (trainees may check progress on mobile). App name: **SAP Training Hub** (SAP highlighted; "SCM" kept out of headings) with the Expound Technivo logo (`public/brand/expound-logo.png` full logo on light backgrounds, `expound-mark.png` on the dark sidebar; favicon `app/icon.png`) and name. Trainees get a welcome screen on first visit, a phase-grouped journey with a "next step" card, a stepper and "What to do now" panel on each topic, and a programme guide at `/guide`. Admins see a setup checklist on `/mentor` until content, questions and users are in place.

Trainee:

- `/learn` – programme strip (start, planned/actual end, days left or late), greeting, "Continue where you left off" card (current topic, segment, next action), small stats (topics done, videos watched, quizzes graded), topic cards with status badge (Locked / Not started / Learn / Prove / Done), progress bar and prerequisites shown on locked cards.
- `/learn/[topicId]` – description, prerequisites, a **Prove brief** card (from Start, above Learn) when the topic has one, Learn list grouped by type with Open / Mark as done / takeaway, Finish Learn button, Prove section with each quiz's state: Request quiz → Waiting for mentor → Start (shows question count and time limit) → Resume → Submitted → Score (graded) → Retake available; a quiz whose predecessor is not yet submitted shows Locked.
- `/quiz/[attemptId]` – the quiz runner (section 8).
- `/results` – own attempts: quiz, date, status, score once graded, feedback.
- `/account` – change password (forced on first login).

Mentor and admin:

- `/mentor` – tiles (active trainees, quiz requests, attempts to finalise, trainees running late); tables: quiz requests with inline Unlock, attempts to review/finalise, trainees with current topic, segment, days in segment vs target, and programme status/dates/days left.
- `/mentor/trainees` and `/mentor/trainees/[id]` – programme card (start, planned/actual end, days left, late, status + note form, status history), topic statuses (move to Prove, mark done with note), quiz access (unlock / grant retake), attempts (all kept; the latest graded per quiz marked "Counts"), videos watched with takeaways.
- `/mentor/review/[attemptId]` – each item with question, options marked trainee-selected and correct, auto marks; inputs for written and justify marks with the model answer and scoring guide shown; feedback; Save draft and Finalise.
- `/admin/users` – list, add (code, name, email, role, mentor, joined on, programme start and planned end (proposed), temporary password), reset password, deactivate/reactivate; trainees show programme dates, status and days left.
- `/admin/content` – topics (add/edit: id, title, seq, phase, prerequisites, description, required for completion, Prove brief (multi-line, column `topics.prove_brief`), target days, active) and per topic its materials (add/edit/reorder/deactivate; type, title, SharePoint link, minutes; Test link opens in a new tab; hint "SharePoint → Share → Copy link").
- `/admin/quizzes` – add/edit quiz settings (id, topic, seq, title, covers, draw basic/advanced, time limit, pass %, active) with live pool counts per level and an availability badge.
- `/admin/import` – question import (section 9) and the import history.
- Export (staff): `/api/export` downloads an .xlsx of attempts (trainee code, name, topic, quiz, started, submitted, status, counts, score, max, %, reviewer, feedback), a sheet of topic progress and a **Trainees** sheet (code, name, mentor, programme start, planned end, actual end, days left, late, status, status note, active).

## 12. Milestones (build in this order; each must run before the next)

1. **Skeleton**: Next.js app, Tailwind, layout and sidebar shell, `lib/db.ts`, `lib/auth.ts`, middleware, login/logout, `/account`, `create-admin` script. Check: the admin logs in and lands on `/mentor`; a new user is forced to change password first.
2. **Admin basics**: users, content (topics and materials), quizzes. Check: add a material with a SharePoint link and open it from Test link.
3. **Trainee Learn**: `/learn`, topic page, start topic, mark done with takeaway, Finish Learn, locking by prerequisites.
4. **Question import**: Check and Import with the report. Check: the sample rows (Status Draft) are ignored; switch them to Active and import; errors show row numbers.
5. **Quiz engine**: request → unlock → start → autosave → timer → submit → auto-mark; sweepExpired. Check: two trainees get different papers; a trainee's browser payload contains no correct answers (inspect the network response).
6. **Mentor**: overview, trainee detail, review and finalise, results release, retake.
7. **Export and polish**: export, empty states, loading states, mobile check, "Performance – coming soon" nav item.

### User guides (`/help`)

- `/help` shows the Trainee Guide to trainees and the Mentor Guide to mentors and admins (admins also get an Admin tab). Linked in the sidebar. "Download PDF" opens `/help-print/<guide>` (print-friendly, browser print to PDF).
- Guide text lives in `content/guide/trainee.md`, `mentor.md`, `admin.md` (markdown, editable without code; `## ` headings build the contents list). Screenshots are in `public/guide/`.
- `npm run guide:screens` (app running locally; needs Playwright with Chromium) seeds demo data (`scripts/guide-demo.mjs`: DEMO-* users, topic DEMO-1, quizzes DEMO-Q1/Q2), captures the screenshots as each demo role and removes the demo data again. Never capture real users.
- Do not add a route-group `loading.tsx` under `app/(app)`: with it, pages opened directly did not update after a server action.

## 13. Out of scope for v1

Performance of existing team members; presentation scheduling and presentation scores (mentors keep using the Assessment Tracker for presentations for now); emails or WhatsApp notifications; AI-drafted marking of written answers; question analytics and template variants; editing questions inside the app.

## 14. Setup and deploy (for Saurabh)

1. Neon: create a project (region closest to India), copy the **pooled** connection string. In the SQL Editor run `db/schema.sql`, then `db/seed.sql`.
2. Local: `.env.local` with `DATABASE_URL` and `SESSION_SECRET`; `npm install`; `npm run create-admin -- SK "Saurabh Kokil" <password>`; `npm run dev`.
3. GitHub: push the repo (private).
4. Vercel (Pro): import the repo, add both environment variables, deploy. Every push to `main` redeploys.
5. In the app: Admin → Content to paste SharePoint links; Admin → Import questions to load the question bank; Admin → Users to add mentors and trainees.

## 15. Open points (Saurabh decides; build so they are easy to change)

- Pass marks per quiz (`pass_pct` stored, hidden).
- Product Master quiz time limit (45 minutes suggested; currently no limit).
- Retake rules beyond "mentor grants one more attempt".
