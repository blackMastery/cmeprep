-- NGN part 1/2: the enum value ALONE. A value added by ALTER TYPE cannot be
-- used in the transaction that adds it, and each migration file runs in its
-- own transaction (same split as 20260822000001_osce_enum.sql).
alter type question_type add value 'ngn';
