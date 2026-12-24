-- Stop serving the answer key through questions.explanation.
--
-- 20260718000004 granted authenticated SELECT on the whole table and
-- questions_select admits any published row, so a signed-in student could
-- read explanations from the browser console mid-exam — and many of them
-- state the answer outright. search_vec is derived from the explanation and
-- leaks its words (and can be searched), so it goes too.
--
-- RLS filters rows, not columns, hence column-level grants. Explanations are
-- now read only by server libs through the service-role client, after the same
-- checks that gate is_correct.
--
-- A table-level grant would silently undo this. When adding a column to
-- questions, grant it the same way ONLY if a student may read it mid-exam;
-- security_invoker views over questions need every column they touch granted.
revoke select on public.questions from anon, authenticated;
grant select (
  id, subject_id, type, difficulty, stem, image_path, is_published,
  deleted_at, created_by, created_at, updated_at, content_updated_at
) on public.questions to authenticated;
