import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

export type AuditAction =
  | "question.create"
  | "question.update"
  | "question.publish"
  | "question.unpublish"
  | "question.delete"
  | "question.restore"
  | "question.bulk_import"
  // Export is a read, but it is a bulk extraction of the answer key — one
  // summary row per download (filters + row count) so a leaked bank can be
  // traced to who pulled it and when.
  | "question.export"
  // Bulk actions write ONE summary row with target null and the ids in meta,
  // matching question.bulk_import — twenty rows per click would drown the log.
  | "question.bulk_publish"
  | "question.bulk_unpublish"
  | "question.bulk_delete"
  | "question.bulk_restore"
  // Permanent, unlike bulk_delete: meta.ids is the only trace left.
  | "question.bulk_purge"
  | "question.image.remove"
  | "option.correctness_change"
  | "case.create"
  | "case.update"
  | "case.publish"
  | "case.unpublish"
  | "case.delete"
  // One summary row per file, like question.bulk_import.
  | "case.import"
  // Question reports resolve per QUESTION — one row per ruling, meta carries
  // the outcome and how many open reports it closed. Soft-deletes emit this
  // too (as not_actionable) so the closure is traceable to the delete.
  | "question.report_resolve"
  | "exam.create"
  | "exam.rename"
  | "exam.delete"
  | "exam.reorder"
  | "exam.availability"
  | "exam.scoring_profile"
  | "exam.document.create"
  | "exam.document.rename"
  | "exam.document.visibility"
  | "exam.document.delete"
  | "specialty.create"
  | "specialty.rename"
  | "specialty.delete"
  | "specialty.reorder"
  | "subject.create"
  | "subject.rename"
  | "subject.delete"
  | "subject.reorder"
  | "user.role_change"
  | "user.trials_change"
  | "user.reset_trials"
  | "user.ban"
  | "user.unban"
  | "subscription.create"
  | "subscription.update"
  | "subscription.cancel"
  | "plan.create"
  | "plan.update"
  | "plan.delete"
  | "plan.reorder"
  | "message.handle"
  | "message.reopen"
  | "message.delete"
  // OSCE grade reports: same triage shape as messages.
  | "osce.report_handle"
  // AI tutor answer feedback: same triage shape.
  | "tutor.feedback_handle"
  // Product reviews (/admin/reviews). Pre-moderation, so approve/reject IS
  // the surface — there is deliberately no site_review.edit (an admin never
  // changes a reviewer's words) and no rejection reason is recorded anywhere,
  // so these rows are the only account of a verdict. Featuring is its own
  // pair because moving a quote onto the marketing page is a second decision
  // on top of publishing. There is no site_review.delete either: the
  // one-per-user unique index IS the "once ever" rule, so deleting a row
  // would silently grant a re-review and erase the record of a rejection.
  | "site_review.approve"
  | "site_review.reject"
  | "site_review.feature"
  | "site_review.unfeature"
  // Study plans: the two sanctioned service-role deletes of a frozen week —
  // both user-initiated/self-healing, audited because RLS was bypassed.
  | "study_plan.dismiss_diagnostic"
  | "study_plan.week_reset"
  // Money-side events. A SUCCESSFUL capture gets no action of its own — the
  // payments row IS the record, and subscription.create already carries
  // paymentId/paypalOrderId/captureId in its meta. There is no
  // payment.amount_mismatch either: with amount_cents and plan_price_cents on
  // the row a mismatch is a SQL predicate, and an audit line would rot the
  // moment someone edited a plan price.
  | "payment.grant_failed"
  | "payment.refund"
  | "payment.refund_currency_mismatch"
  | "payment.denied"
  | "payment.reversed"
  // Reconciliation sweep. payment.reconcile is written every run, even a clean
  // one: a heartbeat in audit_logs is the only way anyone notices the cron has
  // stopped.
  | "payment.reconcile"
  | "payment.reconcile_repair"
  | "payment.reconcile_failed"
  // Analytics rollup job (lib/analytics.ts). Written every run like
  // payment.reconcile — the heartbeat that shows the nightly cron is alive.
  | "analytics.rollup"
  | "analytics.backfill"
  // Org membership lifecycle (SPEC §4/§10). Bulk invites write ONE summary
  // row like question.bulk_import; org.member_join's actor is the joiner
  // (accepting an invite is the one org action a non-admin performs).
  | "org.invite"
  | "org.invite_revoke"
  | "org.invite_resend"
  | "org.member_join"
  | "org.member_remove"
  | "org.member_role_change"
  | "org.member_department_change"
  // Departments are hard-deleted (they are labels, not content), so the
  // delete row's meta carries the name — the only record left of it.
  | "org.department_create"
  | "org.department_rename"
  | "org.department_delete"
  // Org lifecycle + billing (SPEC §5/§11). org_subscription.create covers
  // BOTH grant paths — meta.via says whether PayPal or an admin did it.
  | "org.create"
  | "org.update"
  | "org.suspend"
  | "org.unsuspend"
  | "org_subscription.create"
  | "org_subscription.update"
  | "org_subscription.cancel"
  | "org.assignment_create"
  // meta.changes is a per-field {from,to} diff — an edit can flip members'
  // late/overdue standing, and this row is how an admin explains why.
  | "org.assignment_update"
  | "org.assignment_delete"
  // Courses (course-spec.md). Structure edits are frequent while authoring,
  // so lesson/question saves audit as one row per save, not per field;
  // reorders write ONE row like plan.reorder.
  | "course.create"
  | "course.update"
  | "course.publish"
  | "course.unpublish"
  | "course.delete"
  | "course.restore"
  | "course.module_save"
  | "course.module_delete"
  | "course.module_reorder"
  | "course.lesson_save"
  | "course.lesson_delete"
  | "course.lesson_reorder"
  | "course.question_save"
  | "course.question_delete"
  // On-demand translation (/admin/translations). Regenerate and delete are
  // per (question, language) row — target is the question, meta.language
  // says which — and each language toggle is its own row.
  | "translation.regenerate"
  | "translation.delete"
  | "translation.language_enable"
  | "translation.language_disable"
  // Email outbox (lib/email.ts, lib/notification-scans.ts). email.scan is
  // written every daily run like payment.reconcile — the heartbeat that
  // shows the cron is alive; email.deliver only for SCHEDULED runs that had
  // rows to work (immediate per-event sends write nothing, or the log would
  // carry one row per email).
  | "email.deliver"
  | "email.scan"
  // /admin/emails: an admin re-queued a parked row, ran a job by hand, or
  // sent themselves a sample. One row each — these are the only writes an
  // admin can make to the outbox.
  | "email.retry"
  | "email.run"
  | "email.test"
  // Site copy, policies and contact details (/admin/settings). meta carries
  // the page key, the new version and which fields changed; the text itself
  // is in site_content_versions, which keeps every version.
  | "site_content.update"
  // Exam guides. meta carries the version; exam_guide_versions keeps the text.
  | "exam_guide.save_draft"
  | "exam_guide.publish"
  | "exam_guide.unpublish"
  // Free guides (/admin/settings/guides). A delete is permanent, so its meta
  // keeps the title.
  | "free_guide.create"
  | "free_guide.save_draft"
  | "free_guide.publish"
  | "free_guide.unpublish"
  | "free_guide.delete";

/**
 * Append an admin action to `audit_logs`.
 *
 * Call AFTER the mutation succeeds, and note that failures are swallowed on
 * purpose: losing an audit line must never roll back the content change it
 * describes. `target` stays a bare uuid so it is greppable; the entity type
 * lives in `action`. Put a diff in `meta`, not a snapshot — full stems would
 * bloat the table quickly.
 *
 * `actorId` is nullable because the reconciliation sweep has no actor.
 * audit_logs.actor_id is already nullable with an FK to profiles, so a sentinel
 * uuid would violate the FK — null is the only honest value.
 *
 * `orgId` scopes org-admin actions to their org's audit page; platform-admin
 * and system actions leave it null.
 */
export async function audit(
  actorId: string | null,
  action: AuditAction,
  target?: string | null,
  meta?: Record<string, unknown>,
  orgId?: string | null
): Promise<void> {
  try {
    const { error } = await createAdminClient().from("audit_logs").insert({
      actor_id: actorId,
      action,
      target: target ?? null,
      meta: meta ?? null,
      org_id: orgId ?? null,
    });
    if (error) throw new Error(error.message);
  } catch (error) {
    console.error("audit_log_failed", { action, target, error });
  }
}
