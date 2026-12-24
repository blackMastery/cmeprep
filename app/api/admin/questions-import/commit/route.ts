import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import {
  examInScope,
  requireContentAuthorJson,
  scopeOrgId,
} from "@/lib/admin/content-scope";
import { audit } from "@/lib/admin/audit";
import {
  analyzeUpload,
  deleteImportObject,
  deleteUploadedImages,
  uploadRowImages,
} from "@/lib/admin/import";
import {
  NGN_ADMIN_ONLY,
  parseImportKind,
  type ImportCommitResponse,
  type ImportReport,
} from "@/lib/admin/import-api";
import {
  PLACEHOLDER_SUBJECT_ID,
  type ImportAnalysis,
} from "@/lib/admin/import-core";
import { createPlannedTaxonomy } from "@/lib/admin/import-taxonomy";
import { commitNgnImport } from "@/lib/admin/ngn-import";
import { diffOptions } from "@/lib/admin/option-diff";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyAdminImportFinished } from "@/lib/notifications";
import { uuid } from "@/lib/validation";

/**
 * Rows per insert round-trip. Each chunk costs two sequential calls
 * (questions, then their options), so this is the main lever on how long a
 * full-cap import takes: at 2000 rows, 250 means 16 round-trips instead of
 * the 40 that 100 would cost.
 */
const CHUNK_SIZE = 250;

function reportOf(analysis: ImportAnalysis): ImportReport {
  return {
    fileErrors: analysis.fileErrors,
    lines: analysis.lines,
    counts: analysis.counts,
    creationPlan: analysis.creationPlan,
  };
}

function fail(
  status: number,
  error: string,
  report?: ImportReport
): NextResponse {
  return NextResponse.json<ImportCommitResponse>(
    { ok: false, error, report },
    { status }
  );
}

/**
 * POST /api/admin/questions-import/commit
 * JSON: { kind, objectPath, examId, autoCreate, fileName, fileSha256 }
 *
 * kind "ngn" (case studies) is handled by commitNgnImport. The rest of this
 * describes "standard".
 *
 * Re-parses and re-validates the file from scratch (same code path as
 * preview), creates any planned specialties/subjects under the forced exam,
 * uploads any images the sheet carries, then inserts every valid row as a
 * DRAFT question. All-or-nothing: any insert failure deletes everything this
 * request created — questions AND the image objects it added.
 */

/**
 * The all-or-nothing guarantee below depends on this handler SURVIVING to run
 * `compensate()`. A platform timeout kills the process instead, leaving
 * orphaned drafts and no error — so this must stay comfortably above the
 * worst-case run: a full IMPORT_ROW_CAP file, re-parsed, plus one round-trip
 * per newly created taxonomy row and per image (bounded by IMPORT_IMAGE_CAP,
 * six at a time). 60s is Vercel's Hobby ceiling and within Pro's, so it is
 * safe on either plan.
 */
export const maxDuration = 60;

export async function POST(request: Request) {
  const gate = await requireContentAuthorJson();
  if ("response" in gate) return gate.response;
  const { user, scope } = gate.author;
  const orgId = scopeOrgId(scope);

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body) return fail(400, "Invalid request.");

  const expectedSha = String(body.fileSha256 ?? "");
  if (!/^[a-f0-9]{64}$/.test(expectedSha)) {
    return fail(400, "Run preview first — the commit is missing its file fingerprint.");
  }

  const examIdParsed = uuid().safeParse(String(body.examId ?? ""));
  if (!examIdParsed.success) {
    return fail(400, "Open import from an exam page — examId is required.");
  }

  const admin = createAdminClient();
  // Scope pin: an org author imports into their own bank only — "not yours"
  // and "gone" are deliberately the same answer.
  if (!(await examInScope(admin, examIdParsed.data, scope))) {
    return fail(404, "That exam no longer exists.");
  }
  const { data: exam } = await admin
    .from("exams")
    .select("id, name")
    .eq("id", examIdParsed.data)
    .maybeSingle();
  if (!exam) return fail(404, "That exam no longer exists.");

  const objectPath = String(body.objectPath ?? "");
  const fileName = String(body.fileName ?? "");
  const autoCreate = body.autoCreate === true;

  const kind = parseImportKind(body.kind);
  if (!kind) return fail(400, "Choose what you are uploading.");
  if (kind === "ngn") {
    if (scope.kind !== "platform") return fail(403, NGN_ADMIN_ONLY);
    const response = await commitNgnImport({
      objectPath,
      autoCreate,
      expectedSha,
      fileName,
      exam,
      userId: user.id,
    });
    if (response.body.ok) {
      revalidatePath("/admin/questions");
      revalidatePath("/admin/questions/cases");
      revalidatePath("/admin/subjects");
      revalidatePath("/admin/exams");
    }
    return NextResponse.json<ImportCommitResponse>(response.body, {
      status: response.status,
    });
  }

  const result = await analyzeUpload(objectPath, autoCreate, {
    id: exam.id,
    name: exam.name,
  });
  if (!result.ok) return fail(400, result.error);

  // The file must be byte-identical to the one previewed; otherwise the admin
  // approved a report for a different sheet.
  if (result.fileSha256 !== expectedSha) {
    return fail(
      409,
      "This file changed since the preview — run preview again and re-check the report."
    );
  }

  const { analysis } = result;
  if (analysis.fileErrors.length > 0) {
    return fail(422, analysis.fileErrors[0], reportOf(analysis));
  }
  if (analysis.validRows.length === 0) {
    return fail(422, "No valid rows to import.", reportOf(analysis));
  }
  // Exam-scoped import never creates exams — the exam was chosen on the page.
  if (analysis.creationPlan.exams.length > 0) {
    return fail(
      422,
      "This import cannot create exams. Remove other exam names from the sheet.",
      reportOf(analysis)
    );
  }

  const now = new Date().toISOString();

  const created = await createPlannedTaxonomy(admin, analysis.creationPlan, {
    userId: user.id,
    orgId,
  });
  if (!created.ok) return fail(500, created.error);
  const { createdSpecialties, createdSubjects } = created;

  // ── Patch placeholder subject ids with the real ones ────────
  type InsertableRow = (typeof analysis.validRows)[number] & {
    subjectId: string;
  };
  const rows: InsertableRow[] = [];
  for (const row of analysis.validRows) {
    let subjectId = row.input.subjectId;
    if (subjectId === PLACEHOLDER_SUBJECT_ID) {
      const resolved = created.subjectIdOf(row);
      if (!resolved) {
        return fail(500, `Could not resolve subject for row ${row.rowNumber}.`);
      }
      subjectId = resolved;
    }
    rows.push({ ...row, subjectId });
  }

  // ── Upload images before any question exists ────────────────
  // Deliberately ahead of the insert loop: a picture that cannot be saved
  // should stop the import outright rather than leave half the batch with
  // images and half without. Objects created here are tracked so a later
  // insert failure can undo them too.
  const uploaded = await uploadRowImages(rows, result.images);

  if (uploaded.failures.length > 0) {
    await deleteUploadedImages(uploaded.created);
    const [first] = uploaded.failures;
    return fail(
      422,
      uploaded.failures.length === 1
        ? `Row ${first.rowNumber}: ${first.message} Nothing was imported.`
        : `${uploaded.failures.length} images could not be saved (row ${first.rowNumber}: ${first.message}) Nothing was imported.`,
      reportOf(analysis)
    );
  }

  // ── Chunked inserts with all-or-nothing compensation ────────
  // Hard-deleting on failure is safe here for three reasons: the questions
  // were inserted THIS request, they are drafts (is_published: false), and
  // nothing can reference them yet (tests only ever pick published
  // questions, and question_options cascades on delete).
  const insertedQuestionIds: string[] = [];

  const compensate = async (): Promise<string | null> => {
    // Only paths this request CREATED — a content-addressed path that already
    // existed is shared with an earlier import, and deleting it would blank
    // the image on live questions.
    await deleteUploadedImages(uploaded.created);
    if (insertedQuestionIds.length === 0) return null;
    const { error } = await admin
      .from("questions")
      .delete()
      .in("id", insertedQuestionIds);
    return error
      ? `${insertedQuestionIds.length} draft question(s) may remain without options — check the Drafts filter and delete them.`
      : null;
  };

  for (let start = 0; start < rows.length; start += CHUNK_SIZE) {
    const chunk = rows.slice(start, start + CHUNK_SIZE);

    const questionRows = chunk.map((row) => ({
      id: crypto.randomUUID(),
      subject_id: row.subjectId,
      type: row.input.type,
      difficulty: row.input.difficulty,
      stem: row.input.stem,
      explanation: row.input.explanation,
      image_path: uploaded.pathByRow.get(row.rowNumber) ?? null,
      is_published: false, // drafts, always — publishing stays a deliberate act
      created_by: user.id,
      updated_at: now,
    }));

    const { error: questionsError } = await admin
      .from("questions")
      .insert(questionRows);

    if (questionsError) {
      const leftover = await compensate();
      return fail(
        500,
        leftover
          ? `Import failed while inserting questions. ${leftover}`
          : "Import failed while inserting questions — nothing was kept."
      );
    }
    insertedQuestionIds.push(...questionRows.map((q) => q.id));

    const optionRows = chunk.flatMap((row, index) =>
      diffOptions(questionRows[index].id, [], row.input.options).rows
    );

    // An all-OSCE chunk has no option rows at all.
    if (optionRows.length > 0) {
      const { error: optionsError } = await admin
        .from("question_options")
        .insert(optionRows);

      if (optionsError) {
        const leftover = await compensate();
        return fail(
          500,
          leftover
            ? `Import failed while inserting options. ${leftover}`
            : "Import failed while inserting options — nothing was kept."
        );
      }
    }

    // OSCE answer keys. Compensation needs nothing extra: deleting the
    // questions cascades to question_model_answers.
    const modelAnswerRows = chunk.flatMap((row, index) =>
      row.input.type === "osce"
        ? [
            {
              question_id: questionRows[index].id,
              model_answer: row.input.modelAnswer,
              updated_at: now,
            },
          ]
        : []
    );
    if (modelAnswerRows.length > 0) {
      const { error: modelAnswersError } = await admin
        .from("question_model_answers")
        .insert(modelAnswerRows);

      if (modelAnswersError) {
        const leftover = await compensate();
        return fail(
          500,
          leftover
            ? `Import failed while inserting model answers. ${leftover}`
            : "Import failed while inserting model answers — nothing was kept."
        );
      }
    }
  }

  await audit(
    user.id,
    "question.bulk_import",
    null,
    {
      imported: insertedQuestionIds.length,
      fileName,
      fileSha256: result.fileSha256,
      examId: exam.id,
      createdSpecialties,
      createdSubjects,
      errorRows: analysis.counts.errorRows,
      skipped: analysis.counts.skipped,
      images: uploaded.pathByRow.size,
      imagesUploaded: uploaded.created.length,
    },
    orgId
  );

  // The importer gets the tally by email: a commit can outlive the tab that
  // started it, and the response below is gone the moment it closes.
  await notifyAdminImportFinished(admin, {
    userId: user.id,
    examName: exam.name,
    fileName,
    imported: insertedQuestionIds.length,
    skipped: analysis.counts.skipped,
    errorRows: analysis.counts.errorRows,
    images: uploaded.pathByRow.size,
    createdSpecialties: createdSpecialties.length,
    createdSubjects: createdSubjects.length,
    questionsPath: orgId ? "/org/content/questions" : "/admin/questions",
  });

  // The workbook has served its purpose; nothing reads it again.
  await deleteImportObject(objectPath);

  revalidatePath("/admin/questions");
  revalidatePath("/admin/subjects");
  revalidatePath("/admin/exams");

  return NextResponse.json<ImportCommitResponse>({
    ok: true,
    imported: insertedQuestionIds.length,
    images: uploaded.pathByRow.size,
    createdExams: [],
    createdSpecialties,
    createdSubjects,
  });
}
