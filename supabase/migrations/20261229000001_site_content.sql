-- Marketing copy, policies and contact details an admin can edit
-- (/admin/settings).
--
-- Append-only: a save inserts version n+1 and nothing is ever changed or
-- removed. For the policies that is the record of what the terms said on the
-- day someone agreed to them; for the rest it is the undo. The primary key
-- also settles two admins saving at once, because both try to insert the same
-- version and the second one fails.
--
-- A key with no rows shows the copy built into the app
-- (lib/site-content-defaults.ts). The next migration stores that same copy as
-- version 1. The keys and the shape of `value` live in
-- lib/site-content-core.ts.
--
-- Not the `site_content` table from the first migration: that one keeps a
-- single text per key, so it can hold neither versions nor lists. Nothing
-- reads it, and it is left alone here in case a row was added by hand.
create table site_content_versions (
  key text not null,
  version int not null check (version > 0),
  value jsonb not null,
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now(),
  primary key (key, version)
);

-- Closed to client roles: the text is public, but who edited it and the old
-- versions are not. The server reads it (lib/site-content.ts).
alter table site_content_versions enable row level security;
revoke all on public.site_content_versions from anon, authenticated, service_role;
grant select, insert on public.site_content_versions to service_role;
