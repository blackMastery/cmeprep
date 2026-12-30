-- Free guides: written in /admin/settings/guides, read at /guides by anyone
-- who is signed in. Separate from exam_guide_versions, which is paid.
--
-- A guide's row holds what never changes with an edit: its id (also its folder
-- in both buckets) and its address. Everything an admin writes is in the
-- append-only versions, title, exam and files included, so an edit to a live
-- guide shows nothing to students until it is published.
create table free_guides (
  id uuid primary key default gen_random_uuid(),
  -- /guides/<slug>. The app stops changing it at the first publish, so shared
  -- links keep working.
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  -- When to queue the "new guide" email. Set by a publish, cleared by an
  -- unpublish, so a mistake can still be stopped.
  announce_at timestamptz,
  -- Set once every email is queued. A guide is announced once.
  announced_at timestamptz,
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now()
);

create table free_guide_versions (
  guide_id uuid not null references free_guides on delete cascade,
  version int not null check (version > 0),
  state text not null check (state in ('draft', 'published', 'withdrawn')),
  title text not null check (title <> ''),
  summary text not null default '',
  -- Markdown.
  body text not null default '',
  -- Null for a general guide, and when the exam has been deleted.
  exam_id uuid references exams on delete set null,
  -- Optional: the day an admin last checked fees and dates.
  checked_on date,
  -- [{ path, name, size, type }], in the order students see them.
  files jsonb not null default '[]' check (jsonb_typeof(files) = 'array'),
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now(),
  -- Also settles two admins saving at once.
  primary key (guide_id, version),
  constraint free_guide_published_complete check (
    state <> 'published' or (summary <> '' and body <> '')
  )
);

create index free_guide_versions_exam_idx
  on free_guide_versions (exam_id) where exam_id is not null;

-- One row per guide, without the text. Students see the newest version that is
-- not a draft, if it is published. live_* is null when they see nothing.
create view free_guide_status with (security_invoker = true) as
with latest as (
  select distinct on (guide_id) guide_id, version, state, title, exam_id
  from free_guide_versions
  order by guide_id, version desc
), decided as (
  select distinct on (guide_id)
    guide_id, version, state, title, summary, exam_id, checked_on, created_at
  from free_guide_versions
  where state <> 'draft'
  order by guide_id, version desc
), live as (
  select * from decided where state = 'published'
), first_published as (
  select guide_id, min(created_at) as at
  from free_guide_versions
  where state = 'published'
  group by guide_id
)
select
  g.id as guide_id,
  g.slug,
  g.announce_at,
  g.announced_at,
  latest.version as latest_version,
  latest.state as latest_state,
  latest.title as latest_title,
  latest.exam_id as latest_exam_id,
  live.version as live_version,
  live.title as live_title,
  live.summary as live_summary,
  live.exam_id as live_exam_id,
  live.checked_on as live_checked_on,
  live.created_at as live_at,
  first_published.at as first_published_at
from free_guides g
join latest on latest.guide_id = g.id
left join live on live.guide_id = g.id
left join first_published on first_published.guide_id = g.id;

-- Closed to client roles: drafts live in the same table as published text.
-- Versions can't be changed or deleted one by one, even by the server;
-- deleting the guide takes them all through the cascade.
alter table free_guides enable row level security;
alter table free_guide_versions enable row level security;
revoke all on public.free_guides from anon, authenticated, service_role;
revoke all on public.free_guide_versions from anon, authenticated, service_role;
revoke all on public.free_guide_status from anon, authenticated, service_role;
grant select, insert, update, delete on public.free_guides to service_role;
grant select, insert on public.free_guide_versions to service_role;
grant select on public.free_guide_status to service_role;

-- ── Storage ─────────────────────────────────────────────────
-- Mirrored in config.toml. Every object is under its guide's id. No policies:
-- uploads use a signed URL made by the server, and only the server deletes.
--
-- Images are public, like question-images: pages load fast and cached, and an
-- address can't be guessed. Files are private and go through
-- /api/guides/[id]/files/[fileId], which checks the reader is signed in.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('guide-images', 'guide-images', true, 5242880,
   array['image/png', 'image/jpeg', 'image/webp']),
  ('guide-files', 'guide-files', false, 26214400,
   array[
     'application/pdf',
     'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
     'application/msword',
     'application/vnd.openxmlformats-officedocument.presentationml.presentation',
     'application/vnd.ms-powerpoint',
     'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
     'application/vnd.ms-excel'
   ])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ── Email consent ───────────────────────────────────────────
-- Off until the person asks: the privacy policy promises study tips only to
-- people who ticked a box. The date is when they did, and is null while off.
alter table notification_preferences
  add column new_guides boolean not null default false,
  add column new_guides_consent_at timestamptz;

create index notification_preferences_new_guides_idx
  on notification_preferences (user_id) where new_guides;
