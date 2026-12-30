-- Which "What's new" announcements a person has already opened or dismissed.
-- The features themselves are listed in lib/whats-new-core.ts, so `feature`
-- has no table to point at; the route only stores keys from that list.
create table feature_views (
  user_id uuid not null references profiles on delete cascade,
  feature text not null,
  seen_at timestamptz not null default now(),
  primary key (user_id, feature)
);

-- Closed to client roles: read by the app layout and written by
-- /api/whats-new/seen, both after checking who is asking.
alter table feature_views enable row level security;
revoke all on public.feature_views from anon, authenticated, service_role;
grant select, insert on public.feature_views to service_role;
