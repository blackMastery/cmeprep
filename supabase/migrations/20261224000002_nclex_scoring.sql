-- Partial-credit scoring: the profile an exam scores under, and the points an
-- answer earned (nclex-spec.md §4–5).
--
-- 'nclex' extends partial credit to select-all-that-apply. Every existing exam
-- stays 'standard' (all-or-nothing) and scores exactly as before.
alter table public.exams
  add column scoring_profile text not null default 'standard'
  check (scoring_profile in ('standard', 'nclex'));

-- Copied from the exam when the paper is created, never read live from it:
-- flipping an exam's profile must not re-score papers already dealt.
alter table public.tests
  add column scoring_profile text not null default 'standard'
  check (scoring_profile in ('standard', 'nclex'));

-- Null on every standard-profile row and on all history; is_correct remains
-- the full-credit verdict that the views, streaks and retry pool read.
alter table public.attempts
  add column points_earned smallint,
  add column points_possible smallint,
  add constraint attempts_points_check check (
    num_nonnulls(points_earned, points_possible) in (0, 2)
    and (points_possible is null
         or (points_possible > 0
             and points_earned between 0 and points_possible))
  );
