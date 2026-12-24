-- NGN part 2/2: Next Generation NCLEX formats and case studies.
--
-- One enum value ('ngn') covers every format; the format itself is a column
-- on question_ngn. Any exam can hold these, org private banks included.

create table case_studies (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references exams on delete restrict,
  ref text not null,                       -- the author's id, e.g. 'CS-01'
  title text not null,
  is_published boolean not null default false,
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index case_studies_ref_uidx
  on case_studies (exam_id, ref) where deleted_at is null;

-- The patient chart. A panel appears from item `visible_from` onward.
create table case_exhibits (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references case_studies on delete cascade,
  visible_from smallint not null check (visible_from between 1 and 6),
  position int not null default 0,
  title text not null,
  body_md text not null
);
create index case_exhibits_case_idx on case_exhibits (case_id, visible_from);

-- Case items are ordinary questions rows (ngn or mcq_*).
--
-- `questions` is granted to authenticated column by column (see
-- 20261224000001_hide_explanations.sql), so these two are server-only until
-- something client-side needs them.
alter table questions
  add column case_id uuid references case_studies on delete restrict,
  add column case_position smallint check (case_position between 1 and 6),
  add constraint questions_case_pair_check
    check (num_nonnulls(case_id, case_position) in (0, 2));
create unique index questions_case_position_uidx
  on questions (case_id, case_position)
  where case_id is not null and deleted_at is null;

-- Immutable versions: an edit inserts version n+1 and never updates, so a
-- paper keeps the exact item it was dealt (test_questions.ngn_version).
create table question_ngn (
  question_id uuid not null references questions on delete cascade,
  version int not null check (version > 0),
  format text not null check (format in
    ('highlight', 'matrix', 'dropdown', 'dragdrop', 'grouped', 'bowtie',
     'numeric')),
  scoring_rule text not null check (scoring_rule in
    ('zero_one', 'plus_minus', 'rationale')),
  -- 'rationale' only: the slot that must be right before any other counts.
  cause_slot text,
  content jsonb not null,
  created_at timestamptz not null default now(),
  primary key (question_id, version),
  check ((scoring_rule = 'rationale') = (cause_slot is not null))
);

-- The answer key lives apart from the content so that no query for what the
-- student sees can carry it by accident.
create table question_ngn_keys (
  question_id uuid not null,
  version int not null,
  answer_key jsonb not null,
  primary key (question_id, version),
  foreign key (question_id, version)
    references question_ngn (question_id, version) on delete cascade
);

-- Students can read test_questions. Never put the key, or anything derived
-- from it, there: the version number says nothing about the answer.
alter table test_questions add column ngn_version int;
-- slot id -> chosen choice ids. Null on every other question type.
alter table test_answers  add column response jsonb;
alter table attempts      add column response jsonb;

-- Server-only, like question_options and question_model_answers.
alter table case_studies      enable row level security;
alter table case_exhibits     enable row level security;
alter table question_ngn      enable row level security;
alter table question_ngn_keys enable row level security;
revoke all on case_studies, case_exhibits, question_ngn, question_ngn_keys
  from anon, authenticated;
grant select, insert, update, delete
  on case_studies, case_exhibits, question_ngn, question_ngn_keys
  to service_role;
