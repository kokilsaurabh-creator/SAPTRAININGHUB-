-- Expound SCM Academy – database schema (Neon / PostgreSQL 15+)
-- Run once in the Neon SQL Editor. Safe to re-run: it only creates what is missing.

create extension if not exists pgcrypto;

create table if not exists users (
  id                   uuid primary key default gen_random_uuid(),
  code                 text not null unique,           -- login id, e.g. SCM-T01
  name                 text not null,
  email                text,
  role                 text not null check (role in ('admin','mentor','trainee')),
  mentor_id            uuid references users(id),
  password_hash        text not null,
  must_change_password boolean not null default true,
  active               boolean not null default true,
  joined_on            date,
  created_at           timestamptz not null default now()
);

-- Content master: loaded from the Excel question bank (Admin → Import)
create table if not exists topics (
  id            text primary key,                      -- e.g. 2.1
  title         text not null,
  seq           int  not null,
  phase         text,
  prerequisites text[] not null default '{}',
  description   text,
  prove_brief   text,                                  -- what the trainee presents (shown from Start)
  learn_days    int,
  prove_days    int,
  active        boolean not null default true
);

create table if not exists materials (
  id        text primary key,
  topic_id  text not null references topics(id),
  seq       int  not null,
  type      text not null check (type in ('video','reading','quickref','link')),
  title     text not null,
  url       text,
  minutes   int,
  active    boolean not null default true
);

create table if not exists quizzes (
  id             text primary key,                     -- e.g. PM-Q1
  topic_id       text not null references topics(id),
  seq            int  not null,
  title          text not null,
  covers         text,
  draw_basic     int  not null default 0,
  draw_advanced  int  not null default 0,
  time_limit_min int,
  pass_pct       numeric,
  active         boolean not null default true
);

create table if not exists questions (
  id             text primary key,
  quiz_id        text not null references quizzes(id),
  level          text not null check (level in ('basic','advanced')),
  type           text not null check (type in ('single','multi','written')),
  text           text not null,
  options        jsonb not null default '[]',          -- [{ "key": "A", "text": "..." }]
  correct        text[] not null default '{}',         -- ['B'] or ['A','C']
  points         numeric not null,
  justify        boolean not null default false,
  justify_points numeric not null default 0,
  model_answer   text,
  scoring_guide  text,
  status         text not null default 'active' check (status in ('active','retired')),
  updated_at     timestamptz not null default now()
);
create index if not exists questions_draw_idx on questions (quiz_id, level, status);

alter table topics add column if not exists prove_brief text;

-- Trainee progress
create table if not exists topic_status (
  user_id       uuid not null references users(id) on delete cascade,
  topic_id      text not null references topics(id),
  status        text not null check (status in ('learn','prove','done')),
  started_at    timestamptz not null default now(),
  learn_done_at timestamptz,
  done_at       timestamptz,
  done_by       uuid references users(id),
  mentor_note   text,
  primary key (user_id, topic_id)
);

create table if not exists material_progress (
  user_id     uuid not null references users(id) on delete cascade,
  material_id text not null references materials(id),
  done_at     timestamptz not null default now(),
  takeaway    text,
  primary key (user_id, material_id)
);

-- Quiz access replaces the quiz link register: trainee requests, mentor unlocks.
create table if not exists quiz_access (
  user_id          uuid not null references users(id) on delete cascade,
  quiz_id          text not null references quizzes(id),
  status           text not null check (status in ('requested','unlocked')),
  attempts_allowed int  not null default 0,
  requested_at     timestamptz,
  unlocked_at      timestamptz,
  unlocked_by      uuid references users(id),
  primary key (user_id, quiz_id)
);

create table if not exists attempts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users(id) on delete cascade,
  quiz_id      text not null references quizzes(id),
  started_at   timestamptz not null default now(),
  deadline_at  timestamptz,
  submitted_at timestamptz,
  status       text not null check (status in ('in_progress','submitted','graded')),
  max_points   numeric not null default 0,
  auto_points  numeric,
  total_points numeric,
  reviewed_by  uuid references users(id),
  reviewed_at  timestamptz,
  feedback     text
);
create unique index if not exists attempts_one_open on attempts (user_id, quiz_id) where status = 'in_progress';
create index if not exists attempts_status_idx on attempts (status);

-- Each drawn question is copied into the attempt (snapshot), so later edits
-- to the Excel bank never change how an old attempt is marked.
create table if not exists attempt_items (
  attempt_id      uuid not null references attempts(id) on delete cascade,
  position        int  not null,
  question_id     text not null references questions(id),
  snapshot        jsonb not null,
  selected        text[] not null default '{}',
  written         text,
  justify_text    text,
  auto_points     numeric,
  manual_points   numeric,
  justify_awarded numeric,
  primary key (attempt_id, position)
);

create table if not exists import_log (
  id          serial primary key,
  imported_by uuid references users(id),
  imported_at timestamptz not null default now(),
  summary     jsonb
);

-- Login throttling: 5 failed attempts per code → locked for 10 minutes
create table if not exists login_attempts (
  code         text primary key,
  failures     int not null default 0,
  locked_until timestamptz
);

-- Programme dates and status per trainee (also in db/migrations-002-program.sql)
alter table users add column if not exists program_start_date date;
alter table users add column if not exists planned_end_date date;
alter table users add column if not exists actual_end_date date;
alter table users add column if not exists status text not null default 'on_track';
alter table users add column if not exists status_note text;
do $$ begin
  alter table users add constraint users_status_check check (status in ('on_track','needs_support','on_hold','extended','completed','exited'));
exception when duplicate_object then null; end $$;
alter table topics add column if not exists required_for_completion boolean not null default false;
create table if not exists user_status_history (
  id          serial primary key,
  user_id     uuid not null references users(id) on delete cascade,
  changed_at  timestamptz not null default now(),
  old_status  text,
  new_status  text not null,
  paused_days int not null default 0,
  note        text,
  changed_by  uuid references users(id)
);
create index if not exists user_status_history_user_idx on user_status_history (user_id, changed_at);

-- Mentors can take quizzes as learners; keep their attempts separate from trainees'.
alter table attempts add column if not exists learner_role text not null default 'trainee';
do $$ begin
  alter table attempts add constraint attempts_learner_role_chk check (learner_role in ('trainee','mentor'));
exception when duplicate_object then null; end $$;
update attempts a set learner_role = 'mentor' from users u where u.id = a.user_id and u.role = 'mentor' and a.learner_role <> 'mentor';
create index if not exists attempts_learner_role_idx on attempts (learner_role);
