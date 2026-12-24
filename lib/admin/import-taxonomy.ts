import "server-only";

import { audit } from "@/lib/admin/audit";
import { normalizeKey, type CreationPlan } from "@/lib/admin/import-core";
import { listHierarchy, nextPosition } from "@/lib/admin/taxonomy";
import type { createAdminClient } from "@/lib/supabase/admin";

const UNIQUE_VIOLATION = "23505";

type RowNames = { examName: string; specialtyName: string; subjectName: string };

/**
 * Create the specialties and subjects an import planned. They are kept even
 * if the import then fails: they are empty, and the next try reuses them.
 */
export async function createPlannedTaxonomy(
  admin: ReturnType<typeof createAdminClient>,
  plan: CreationPlan,
  actor: { userId: string; orgId: string | null }
): Promise<
  | {
      ok: true;
      createdSpecialties: string[];
      createdSubjects: string[];
      /** A row's subject, whether it was planned or already there. */
      subjectIdOf: (row: RowNames) => string | undefined;
    }
  | { ok: false; error: string }
> {
  // ── Execute the taxonomy creation plan ──────────────────────
  // Fully-qualified case-insensitive keys mirror the core; 23505 means an
  // exact-name race with another admin — refetch SCOPED BY PARENT (subject
  // names are only unique per specialty now, so a bare name lookup would be
  // ambiguous) and continue.
  const hierarchy = await listHierarchy();

  const examIdByNorm = new Map<string, string>();
  const specialtyIdByKey = new Map<string, string>();
  const subjectIdByKey = new Map<string, string>();
  const specialtyPositions = new Map<string, { position: number }[]>();
  const subjectPositions = new Map<string, { position: number }[]>();

  for (const hierarchyExam of hierarchy) {
    const examNorm = normalizeKey(hierarchyExam.name);
    examIdByNorm.set(examNorm, hierarchyExam.id);
    for (const sp of hierarchyExam.specialties) {
      const specKey = `${examNorm}::${normalizeKey(sp.name)}`;
      specialtyIdByKey.set(specKey, sp.id);
      specialtyPositions.set(
        hierarchyExam.id,
        [
          ...(specialtyPositions.get(hierarchyExam.id) ?? []),
          { position: sp.position },
        ]
      );
      for (const subject of sp.subjects) {
        const subjKey = `${specKey}::${normalizeKey(subject.name)}`;
        subjectIdByKey.set(subjKey, subject.id);
        subjectPositions.set(
          sp.id,
          [
            ...(subjectPositions.get(sp.id) ?? []),
            { position: subject.position },
          ]
        );
      }
    }
  }

  const createdSpecialties: string[] = [];
  const createdSubjects: string[] = [];

  for (const planned of plan.specialties) {
    const examNorm = normalizeKey(planned.examName);
    const key = `${examNorm}::${normalizeKey(planned.name)}`;
    if (specialtyIdByKey.has(key)) continue;

    const examId = examIdByNorm.get(examNorm);
    if (!examId) {
      return { ok: false, error: `Missing exam for specialty "${planned.name}".` };
    }

    const siblings = specialtyPositions.get(examId) ?? [];
    const { data, error } = await admin
      .from("specialties")
      .insert({
        exam_id: examId,
        name: planned.name,
        position: nextPosition(siblings),
      })
      .select("id")
      .single();

    if (error?.code === UNIQUE_VIOLATION) {
      const { data: existing } = await admin
        .from("specialties")
        .select("id")
        .eq("exam_id", examId)
        .eq("name", planned.name)
        .maybeSingle();
      if (!existing)
        return { ok: false, error: `Could not create specialty "${planned.name}".` };
      specialtyIdByKey.set(key, existing.id);
      continue;
    }
    if (error || !data) {
      return { ok: false, error: `Could not create specialty "${planned.name}".` };
    }

    specialtyIdByKey.set(key, data.id);
    specialtyPositions.set(examId, [...siblings, { position: siblings.length }]);
    createdSpecialties.push(`${planned.examName} › ${planned.name}`);
    await audit(
      actor.userId,
      "specialty.create",
      data.id,
      { name: planned.name, examId, via: "bulk_import" },
      actor.orgId
    );
  }

  for (const planned of plan.subjects) {
    const specKey = `${normalizeKey(planned.examName)}::${normalizeKey(planned.specialtyName)}`;
    const key = `${specKey}::${normalizeKey(planned.name)}`;
    if (subjectIdByKey.has(key)) continue;

    const specialtyId = specialtyIdByKey.get(specKey);
    if (!specialtyId) {
      return { ok: false, error: `Missing specialty for subject "${planned.name}".` };
    }

    const siblings = subjectPositions.get(specialtyId) ?? [];
    const { data, error } = await admin
      .from("subjects")
      .insert({
        specialty_id: specialtyId,
        name: planned.name,
        position: nextPosition(siblings),
      })
      .select("id")
      .single();

    if (error?.code === UNIQUE_VIOLATION) {
      const { data: existing } = await admin
        .from("subjects")
        .select("id")
        .eq("specialty_id", specialtyId)
        .eq("name", planned.name)
        .maybeSingle();
      if (!existing)
        return { ok: false, error: `Could not create subject "${planned.name}".` };
      subjectIdByKey.set(key, existing.id);
      continue;
    }
    if (error || !data) {
      return { ok: false, error: `Could not create subject "${planned.name}".` };
    }

    subjectIdByKey.set(key, data.id);
    subjectPositions.set(specialtyId, [
      ...siblings,
      { position: siblings.length },
    ]);
    createdSubjects.push(`${planned.specialtyName} › ${planned.name}`);
    await audit(
      actor.userId,
      "subject.create",
      data.id,
      { name: planned.name, specialtyId, via: "bulk_import" },
      actor.orgId
    );
  }

  return {
    ok: true,
    createdSpecialties,
    createdSubjects,
    subjectIdOf: (row) =>
      subjectIdByKey.get(
        `${normalizeKey(row.examName)}::${normalizeKey(row.specialtyName)}::${normalizeKey(row.subjectName)}`
      ),
  };
}
