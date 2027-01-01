-- ── Hide exams that are not for sale from direct reads ──────
--
-- The app lists an exam with is_active = false only in /admin and to people
-- who hold it (canAccessExam / visibleExamsFor in lib/entitlements-core.ts).
-- The policies still let any signed-in account read its name, its subjects
-- and its published questions through the API. This closes that.
--
-- Deliberately LOOSER than the app's rule, which stays the real gate: RLS
-- also feeds receipts, past papers, bookmarks and the accuracy views, and
-- those must survive a withdrawal. So a past purchase, or having sat a test
-- on the exam, keeps it readable here even though the app won't start a new
-- test on it.
--
-- Sets rather than the old one-row-at-a-time *_is_visible(id) functions:
-- `in (select f())` runs once per query, where those ran once per question.
--
-- SECURITY DEFINER for the reason those had it: a policy must not query
-- another RLS'd table as the caller. They take no arguments and answer only
-- for auth.uid(), so calling them directly reveals nothing new.
create function public.readable_exam_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select e.id
  from public.exams e
  where case
    -- Private banks are never sold, so membership alone decides.
    when e.org_id is not null then exists (
      select 1 from public.org_members m
      where m.org_id = e.org_id and m.user_id = auth.uid()
    )
    when e.is_active then true
    else
      exists (
        select 1 from public.subscriptions s
        where s.user_id = auth.uid()
          and (
            s.exam_id = e.id
            -- All-access names no exam, so once it ends there is no receipt
            -- to keep readable.
            or (s.exam_id is null
                and s.status = 'active'
                and s.current_period_end > now())
          )
      )
      or exists (
        select 1
        from public.org_members m
        join public.org_subscriptions os on os.org_id = m.org_id
        where m.user_id = auth.uid()
          and (
            os.exam_id = e.id
            -- 14 days is ORG_GRACE_DAYS in lib/orgs-core.ts.
            or (os.exam_id is null
                and os.status = 'active'
                and os.current_period_end > now() - interval '14 days')
          )
      )
      or exists (
        select 1 from public.tests t
        where t.user_id = auth.uid()
          and t.config ->> 'exam_id' = e.id::text
      )
  end;
$$;

create function public.readable_subject_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.id
  from public.subjects s
  join public.specialties sp on sp.id = s.specialty_id
  where sp.exam_id in (select public.readable_exam_ids());
$$;

revoke execute on function
  public.readable_exam_ids(),
  public.readable_subject_ids()
from public, anon;
grant execute on function
  public.readable_exam_ids(),
  public.readable_subject_ids()
to authenticated, service_role;

drop policy exams_select on exams;
create policy exams_select on exams
  for select to authenticated
  using (
    (select public.is_admin())
    or id in (select public.readable_exam_ids())
  );

drop policy specialties_select on specialties;
create policy specialties_select on specialties
  for select to authenticated
  using (
    (select public.is_admin())
    or exam_id in (select public.readable_exam_ids())
  );

drop policy subjects_select on subjects;
create policy subjects_select on subjects
  for select to authenticated
  using (
    (select public.is_admin())
    or id in (select public.readable_subject_ids())
  );

drop policy questions_select on questions;
create policy questions_select on questions
  for select to authenticated
  using (
    (select public.is_admin())
    or (is_published
        and deleted_at is null
        and subject_id in (select public.readable_subject_ids()))
  );

-- Still SECURITY DEFINER (see 20260718000003), so the policy above doesn't
-- cover it and the rule goes in its own WHERE. Same columns, so the grants
-- carry over.
create or replace view public.question_options_public
  with (security_invoker = false, security_barrier = true) as
  select qo.id, qo.question_id, qo.label, qo.position
  from public.question_options qo
  join public.questions q on q.id = qo.question_id
  where q.is_published
    and q.deleted_at is null
    and qo.deleted_at is null
    and q.subject_id in (select public.readable_subject_ids());

-- Nothing uses these any more.
drop function public.exam_is_visible(uuid);
drop function public.specialty_is_visible(uuid);
drop function public.subject_is_visible(uuid);

comment on column exams.is_active is
  'For sale. When false, a public exam is visible only in /admin and to people who hold it.';
