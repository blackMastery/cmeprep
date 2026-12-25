-- Leave case study questions out of the count that study plans are sized by.
--
-- They are dealt six at a time as a whole case, never singly, so a subject
-- with 4 questions and one case looked like 10 and got focus sessions it could
-- not fill. question_count keeps them, and so does subject_question_counts:
-- that one decides whether a subject can be picked in the wizard, and a
-- subject holding only case studies can be.

-- security_invoker: the view reads this column as the student. The id only
-- says which questions belong together; case_studies itself stays closed.
grant select (case_id) on public.questions to authenticated;

create or replace view public.exam_subject_counts
  with (security_invoker = true) as
  select
    sp.exam_id,
    s.id as subject_id,
    s.name as subject_name,
    (count(q.id) filter (where q.is_published and q.deleted_at is null))::int as question_count,
    (count(q.id) filter (where q.is_published and q.deleted_at is null
                           and q.type <> 'osce'
                           and q.case_id is null))::int as mcq_question_count
  from subjects s
  join specialties sp on sp.id = s.specialty_id
  left join questions q on q.subject_id = s.id
  group by sp.exam_id, s.id, s.name;
