-- Mentors can take quizzes as learners; keep their attempts separate from trainees'.
alter table attempts add column if not exists learner_role text not null default 'trainee';
do $$ begin
  alter table attempts add constraint attempts_learner_role_chk check (learner_role in ('trainee','mentor'));
exception when duplicate_object then null; end $$;
update attempts a set learner_role = 'mentor' from users u where u.id = a.user_id and u.role = 'mentor' and a.learner_role <> 'mentor';
create index if not exists attempts_learner_role_idx on attempts (learner_role);
