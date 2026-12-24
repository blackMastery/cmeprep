import "server-only";

import { audit } from "@/lib/admin/audit";
import {
  downloadImport,
  deleteImportObject,
  loadWorkbook,
  MAX_SCAN_ROWS,
  readCells,
  sha256,
  taxonomySnapshot,
  toArrayBuffer,
} from "@/lib/admin/import";
import type {
  ImportCommitResponse,
  ImportPreviewResponse,
  ImportReport,
} from "@/lib/admin/import-api";
import {
  normalizeStem,
  PLACEHOLDER_SUBJECT_ID,
  type ReportLine,
} from "@/lib/admin/import-core";
import { createPlannedTaxonomy } from "@/lib/admin/import-taxonomy";
import {
  CASE_SHEET,
  NGN_COLUMNS,
  parseNgnWorkbook,
  STANDALONE_SHEET,
  TYPE_GUIDE,
  type ImportItem,
  type NgnAnalysis,
} from "@/lib/admin/ngn-import-core";
import { diffOptions } from "@/lib/admin/option-diff";
import { fetchAllRows } from "@/lib/fetch-all";
import { notifyAdminImportFinished } from "@/lib/notifications";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * The case-study importer around its pure core (ngn-import-core.ts): reads
 * the workbook, writes the drafts, builds the template.
 */

type Exam = { id: string; name: string };

/**
 * Mixed into the file's fingerprint, so a commit can only confirm a preview
 * of the SAME upload type: one of a standard preview never matches here, and
 * the other way round.
 */
const fingerprint = (buffer: ArrayBuffer) =>
  sha256(new TextEncoder().encode(`ngn:${sha256(buffer)}`));

async function analyze(input: {
  objectPath: unknown;
  autoCreate: boolean;
  exam: Exam;
}): Promise<
  | { ok: true; fileSha256: string; analysis: NgnAnalysis }
  | { ok: false; error: string }
> {
  const download = await downloadImport(input.objectPath);
  if (!download.ok) return download;
  const loaded = await loadWorkbook(download.buffer);
  if (!loaded.ok) return loaded;

  const sheets = loaded.workbook.worksheets.map((ws) => ({
    name: ws.name,
    header: readCells(ws, 1),
    rows: Array.from(
      { length: Math.max(0, Math.min(ws.rowCount, MAX_SCAN_ROWS) - 1) },
      (_, i) => ({ rowNumber: i + 2, cells: readCells(ws, i + 2) })
    ),
  }));

  const [taxonomy, existing] = await Promise.all([
    taxonomySnapshot(),
    createAdminClient()
      .from("case_studies")
      .select("ref")
      .eq("exam_id", input.exam.id)
      .is("deleted_at", null),
  ]);
  if (existing.error) return { ok: false, error: "Could not read the exam's case studies." };

  return {
    ok: true,
    fileSha256: fingerprint(download.buffer),
    analysis: parseNgnWorkbook(sheets, taxonomy, {
      autoCreateTaxonomy: input.autoCreate,
      exam: input.exam,
      existingRefs: existing.data.map((c) => c.ref),
    }),
  };
}

function reportOf(analysis: NgnAnalysis, extra: ReportLine[] = []): ImportReport {
  return {
    fileErrors: analysis.fileErrors,
    lines: [...extra, ...analysis.lines],
    counts: {
      ...analysis.counts,
      warnings: analysis.counts.warnings + extra.length,
      skipped: 0,
      withImages: 0,
    },
    creationPlan: analysis.creationPlan,
    cases: analysis.cases.length,
  };
}

/** Standalone items have no id, so uploading a file twice would copy them. */
async function duplicateWarnings(items: readonly ImportItem[]): Promise<ReportLine[]> {
  const subjectIds = [
    ...new Set(items.map((i) => i.subjectId).filter((id) => id !== PLACEHOLDER_SUBJECT_ID)),
  ];
  if (subjectIds.length === 0) return [];
  const { data } = await fetchAllRows((from, to) =>
    createAdminClient()
      .from("questions")
      .select("id, subject_id, stem, explanation")
      .in("subject_id", subjectIds)
      .is("deleted_at", null)
      .order("id")
      .range(from, to)
  );
  // Stem AND explanation: every bow-tie item has the same stem.
  const print = (q: { stem: string; explanation: string }) =>
    `${normalizeStem(q.stem)}\n${normalizeStem(q.explanation)}`;
  const known = new Set((data ?? []).map((q) => `${q.subject_id}\n${print(q)}`));
  return items
    .filter((i) => known.has(`${i.subjectId}\n${print(i)}`))
    .map((i) => ({
      row: i.rowNumber,
      severity: "warning",
      message: `This question is already in ${i.specialtyName} › ${i.subjectName}. Importing adds a second copy.`,
    }));
}

export async function previewNgnImport(input: {
  objectPath: unknown;
  autoCreate: boolean;
  exam: Exam;
}): Promise<ImportPreviewResponse> {
  const result = await analyze(input);
  if (!result.ok) return result;
  return {
    ok: true,
    fileSha256: result.fileSha256,
    report: reportOf(
      result.analysis,
      await duplicateWarnings(result.analysis.standalone)
    ),
  };
}

/** Ids per `.in()`: they travel in the URL. */
const ID_BATCH = 150;

/** Insert everything as drafts, or nothing. */
export async function commitNgnImport(input: {
  objectPath: string;
  autoCreate: boolean;
  expectedSha: string;
  fileName: string;
  exam: Exam;
  userId: string;
}): Promise<{ status: number; body: ImportCommitResponse }> {
  const refuse = (status: number, error: string, report?: ImportReport) => ({
    status,
    body: { ok: false as const, error, report },
  });

  const result = await analyze(input);
  if (!result.ok) return refuse(400, result.error);
  if (result.fileSha256 !== input.expectedSha) {
    return refuse(
      409,
      "The file or its type changed since the preview — run preview again and re-check the report."
    );
  }
  const { analysis } = result;
  const { cases, standalone } = analysis;
  if (analysis.fileErrors.length > 0) {
    return refuse(422, analysis.fileErrors[0], reportOf(analysis));
  }
  if (analysis.counts.errorRows > 0) {
    return refuse(422, "Fix every error first. Nothing was imported.", reportOf(analysis));
  }
  if (cases.length + standalone.length === 0) {
    return refuse(422, "The file has no questions in it.", reportOf(analysis));
  }

  const admin = createAdminClient();
  const taxonomy = await createPlannedTaxonomy(admin, analysis.creationPlan, {
    userId: input.userId,
    orgId: null,
  });
  if (!taxonomy.ok) return refuse(500, taxonomy.error);

  // ── Build every row first, so nothing is written for a bad one ──
  const now = new Date().toISOString();
  const caseRows = cases.map((c) => ({
    id: crypto.randomUUID(),
    exam_id: input.exam.id,
    ref: c.ref,
    title: c.title,
    is_published: false,
    created_by: input.userId,
  }));
  const placed = [
    ...cases.flatMap((c, i) =>
      c.items.map((item, position) => ({
        item,
        case_id: caseRows[i].id as string | null,
        case_position: (position + 1) as number | null,
      }))
    ),
    ...standalone.map((item) => ({ item, case_id: null, case_position: null })),
  ].map((p) => ({
    ...p,
    id: crypto.randomUUID(),
    subjectId:
      p.item.subjectId === PLACEHOLDER_SUBJECT_ID
        ? taxonomy.subjectIdOf(p.item)
        : p.item.subjectId,
  }));
  const homeless = placed.find((p) => !p.subjectId);
  if (homeless) {
    return refuse(500, `Could not find the subject for row ${homeless.item.rowNumber}.`);
  }

  const ngn = placed.flatMap(({ id, item }) => (item.type === "ngn" ? [{ id, ...item.ngn }] : []));
  const inserts = [
    () => admin.from("case_studies").insert(caseRows),
    () =>
      admin.from("case_exhibits").insert(
        cases.flatMap((c, i) =>
          c.panels.map((p) => ({
            case_id: caseRows[i].id,
            visible_from: p.visibleFrom,
            position: p.position,
            title: p.title,
            body_md: p.bodyMd,
          }))
        )
      ),
    () =>
      admin.from("questions").insert(
        placed.map((p) => ({
          id: p.id,
          subject_id: p.subjectId!,
          type: p.item.type,
          difficulty: "medium" as const,
          stem: p.item.stem,
          explanation: p.item.explanation,
          is_published: false,
          created_by: input.userId,
          updated_at: now,
          case_id: p.case_id,
          case_position: p.case_position,
        }))
      ),
    () =>
      admin.from("question_ngn").insert(
        ngn.map((n) => ({
          question_id: n.id,
          version: 1,
          format: n.content.format,
          scoring_rule: n.rule,
          cause_slot: n.causeSlot,
          content: n.content,
        }))
      ),
    () =>
      admin
        .from("question_ngn_keys")
        .insert(ngn.map((n) => ({ question_id: n.id, version: 1, answer_key: n.key }))),
    () =>
      admin
        .from("question_options")
        .insert(
          placed.flatMap(({ id, item }) =>
            item.type === "mcq_multi" ? diffOptions(id, [], item.options).rows : []
          )
        ),
  ];

  for (const insert of inserts) {
    const { error } = await insert();
    if (!error) continue;
    console.error("ngn_import_failed", error);
    // Safe to delete outright: these are drafts made by this request, so
    // nothing can point at them. Versions, keys, options and exhibits cascade.
    let leftover = false;
    for (let i = 0; i < placed.length; i += ID_BATCH) {
      const ids = placed.slice(i, i + ID_BATCH).map((p) => p.id);
      leftover ||= (await admin.from("questions").delete().in("id", ids)).error !== null;
    }
    for (let i = 0; i < caseRows.length; i += ID_BATCH) {
      const ids = caseRows.slice(i, i + ID_BATCH).map((c) => c.id);
      leftover ||= (await admin.from("case_studies").delete().in("id", ids)).error !== null;
    }
    return refuse(
      500,
      leftover
        ? "Import failed, and some drafts may remain. Check the Drafts filter and delete them."
        : "Import failed — nothing was kept."
    );
  }

  await audit(input.userId, "case.import", null, {
    cases: caseRows.map((c) => ({ id: c.id, ref: c.ref })),
    imported: placed.length,
    standalone: standalone.length,
    fileName: input.fileName,
    fileSha256: result.fileSha256,
    examId: input.exam.id,
    createdSpecialties: taxonomy.createdSpecialties,
    createdSubjects: taxonomy.createdSubjects,
  });
  await notifyAdminImportFinished(admin, {
    userId: input.userId,
    examName: input.exam.name,
    fileName: input.fileName,
    imported: placed.length,
    skipped: 0,
    errorRows: 0,
    images: 0,
    createdSpecialties: taxonomy.createdSpecialties.length,
    createdSubjects: taxonomy.createdSubjects.length,
    questionsPath: "/admin/questions",
  });
  await deleteImportObject(input.objectPath);

  return {
    status: 200,
    body: {
      ok: true,
      imported: placed.length,
      cases: cases.length,
      images: 0,
      createdExams: [],
      createdSpecialties: taxonomy.createdSpecialties,
      createdSubjects: taxonomy.createdSubjects,
    },
  };
}

/** The blank workbook: two sheets to fill in and a guide the parser ignores. */
export async function buildNgnTemplateBuffer(): Promise<ArrayBuffer> {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  // Text everywhere: stops Excel turning "1/2" into a date.
  const style = { numFmt: "@", alignment: { wrapText: true, vertical: "top" as const } };

  for (const name of [CASE_SHEET, STANDALONE_SHEET]) {
    const ws = workbook.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
    ws.columns = NGN_COLUMNS.map((c) => ({ header: c.header, key: c.key, width: c.width, style }));
    ws.getRow(1).font = { bold: true };
    NGN_COLUMNS.forEach((c, i) => {
      ws.getCell(1, i + 1).note = c.note;
    });
  }

  const guide = workbook.addWorksheet("Guide", { views: [{ state: "frozen", ySplit: 1 }] });
  guide.columns = [
    { header: "Type to enter", key: "itemType", width: 28, style },
    { header: "Exhibit example", key: "exhibit", width: 36, style },
    { header: "Stem example", key: "stem", width: 46, style },
    { header: "Answer choices example", key: "choices", width: 50, style },
    { header: "Correct answer(s) example", key: "correct", width: 50, style },
  ];
  guide.getRow(1).font = { bold: true };
  for (const row of TYPE_GUIDE) guide.addRow(row);

  return toArrayBuffer(workbook);
}
