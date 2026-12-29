-- Exam guides: how to apply for an exam, what it tests, and how the question
-- set helps. Written at /admin/exams/[id]/guide, read by paying students at
-- /resources/guides/[examId].
--
-- Append-only, like site_content_versions: saving a draft, publishing and
-- unpublishing each insert version n+1. That gives the history and the undo,
-- and the primary key settles two admins saving at once. Students get the
-- newest row that is not a draft, if it is 'published', so a draft written
-- after publishing never changes what they read.
create table exam_guide_versions (
  exam_id uuid not null references exams on delete cascade,
  version int not null check (version > 0),
  state text not null check (state in ('draft', 'published', 'withdrawn')),
  subtitle text not null default '',
  -- Markdown.
  about text not null default '',
  questions_help text not null default '',
  -- The day an admin last checked the fees and dates against the official
  -- pages. Students see it.
  checked_on date,
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now(),
  primary key (exam_id, version),
  constraint exam_guide_published_complete check (
    state <> 'published'
    or (about <> '' and questions_help <> '' and checked_on is not null)
  )
);

-- One row per exam that has a guide, without the text, so that lists and
-- badges never load what a locked exam must not show. live_* is null when
-- students see no guide.
create view exam_guide_status with (security_invoker = true) as
with latest as (
  select distinct on (exam_id) exam_id, version, state
  from exam_guide_versions
  order by exam_id, version desc
), decided as (
  select distinct on (exam_id) exam_id, version, state, checked_on
  from exam_guide_versions
  where state <> 'draft'
  order by exam_id, version desc
)
select
  latest.exam_id,
  latest.version as latest_version,
  latest.state as latest_state,
  case when decided.state = 'published' then decided.version end as live_version,
  case when decided.state = 'published' then decided.checked_on end as live_checked_on
from latest
left join decided using (exam_id);

-- Closed to client roles: who may read a guide is the paid rule in
-- lib/entitlements-core.ts, which RLS can't express (see exam_documents).
-- No update or delete for the server either; deleting an exam still cascades.
alter table exam_guide_versions enable row level security;
revoke all on public.exam_guide_versions from anon, authenticated, service_role;
revoke all on public.exam_guide_status from anon, authenticated, service_role;
grant select, insert on public.exam_guide_versions to service_role;
grant select on public.exam_guide_status to service_role;
