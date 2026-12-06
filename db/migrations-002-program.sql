-- 002: programme dates and status per trainee. Safe to re-run.
alter table users add column if not exists program_start_date date;
alter table users add column if not exists planned_end_date date;
alter table users add column if not exists actual_end_date date;
alter table users add column if not exists status text not null default 'on_track';
alter table users add column if not exists status_note text;
do $$ begin
  alter table users add constraint users_status_check check (status in ('on_track','needs_support','on_hold','extended','completed','exited'));
exception when duplicate_object then null; end $$;
alter table topics add column if not exists required_for_completion boolean not null default false;
update topics set required_for_completion = true where id in ('1.1','2.1','2.2') and required_for_completion = false;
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
