import { storableText } from "@/lib/storable-text";
import { questionSchema, type QuestionInput } from "@/lib/validation";

/**
 * Pure core of the bulk question importer.
 *
 * Deliberately free of exceljs and of any `server-only` import so Vitest can
 * cover every rule without touching a workbook: the server boundary
 * (lib/admin/import.ts) reduces an .xlsx to a plain cell matrix and this
 * module does everything else. Preview and commit both run through here, so
 * the two paths cannot drift.
 */

/**
 * Rows accepted per upload.
 *
 * The ceiling is the commit route's wall-clock, not the parser: it inserts
 * sequentially and re-parses the workbook to re-verify the file hash, so this
 * number is only safe alongside CHUNK_SIZE and `maxDuration` on
 * app/api/admin/questions-import/{preview,commit}. Raise all three together —
 * a commit killed mid-loop cannot run its own compensation, which is how you
 * get orphaned drafts with no options and no error.
 *
 * MAX_SCAN_ROWS in lib/admin/import.ts (5000) is the hard stop above this.
 */
export const IMPORT_ROW_CAP = 2000;

/**
 * Rows of the downloadable template that carry dropdown validation.
 *
 * Deliberately NOT IMPORT_ROW_CAP: the template pre-fills a data-validation
 * rule per row, so tying it to the cap would bloat the file every time the
 * cap rises. Anyone pasting past this still imports fine — they just lose the
 * dropdown affordance.
 */
export const TEMPLATE_VALIDATION_ROWS = 500;

/**
 * Images accepted per upload.
 *
 * Each one costs a Storage round-trip inside the commit route's 60s
 * `maxDuration`, on top of the inserts — a much tighter budget than
 * IMPORT_ROW_CAP, which only has to pay for chunked inserts. Rows without
 * images are unaffected.
 */
export const IMPORT_IMAGE_CAP = 200;

/**
 * Stand-in subjectId for rows whose subject will be auto-created at commit.
 * All-zeros is a valid Postgres uuid (and passes z.guid()), so rows can be
 * schema-validated at preview time before the real id exists.
 */
export const PLACEHOLDER_SUBJECT_ID = "00000000-0000-0000-0000-000000000000";

export const OPTION_LETTERS = [
  "A",
  "B",
  "C",
  "D",
  "E",
  "F",
  "G",
  "H",
] as const;
export type OptionLetter = (typeof OPTION_LETTERS)[number];

export type ColumnDef = {
  key: string;
  header: string;
  /** File-level requirement: the COLUMN must exist in the sheet. */
  required: boolean;
  /** Template: header-cell note documenting the rules. */
  note: string;
  /** Template: column width. */
  width: number;
  /** Template: wrap text in data cells. */
  wrap?: boolean;
  /** Template: inline-list dropdown values. */
  dropdown?: readonly string[];
  /**
   * Template: include this column in the generated file. Defaults to true.
   *
   * `false` keeps the column fully supported by the PARSER — sheets that
   * already carry it import exactly as before — while leaving it out of the
   * blank template handed to new admins. Dropping a column outright would
   * silently discard data in existing files.
   */
  inTemplate?: boolean;
};

/** Single source of truth for the parser AND the downloadable template. */
export const COLUMNS: readonly ColumnDef[] = [
  {
    key: "exam",
    header: "Exam",
    required: false,
    inTemplate: false,
    note: "Optional legacy column. New templates omit Exam — the exam is chosen on the exam page before you download the template. If present, the name must match that exam.",
    width: 20,
  },
  {
    key: "specialty",
    header: "Specialty",
    required: false,
    note: "Optional. Specialty within the selected exam — leave blank to use the default specialty (only when importing into the default exam).",
    width: 20,
  },
  {
    key: "subject",
    header: "Subject",
    required: true,
    note: "Required. Subject name within the specialty under the selected exam. Unknown names are created automatically when auto-create is enabled.",
    width: 18,
  },
  {
    key: "type",
    header: "Type",
    required: false,
    // In the template since OSCE landed: "osce" has no column-free default,
    // so admins need somewhere to say it. Old sheets without the column still
    // parse exactly as before (default single).
    note: "Optional. single, multi or osce (default single). Image questions must be created in the editor.",
    width: 10,
    dropdown: ["single", "multi", "osce"],
  },
  {
    key: "difficulty",
    header: "Difficulty",
    required: false,
    inTemplate: false,
    note: "Optional. easy, medium or hard (default medium).",
    width: 12,
    dropdown: ["easy", "medium", "hard"],
  },
  {
    key: "stem",
    header: "Stem",
    required: true,
    note: "Required. The question text, at least 10 characters.",
    width: 64,
    wrap: true,
  },
  {
    key: "explanation",
    header: "Explanation",
    required: true,
    note: "Required. Shown in review after submitting, at least 10 characters.",
    width: 56,
    wrap: true,
  },
  {
    key: "modelAnswer",
    header: "Model Answer",
    required: false,
    note: 'Required when Type is "osce" — the answer key the AI grades typed answers against, at least 10 characters. Must be empty for other types.',
    width: 56,
    wrap: true,
  },
  ...OPTION_LETTERS.map(
    (letter): ColumnDef => ({
      key: `option${letter}`,
      header: `Option ${letter}`,
      // At least two option columns must exist for a valid sheet.
      required: letter === "A" || letter === "B",
      note:
        letter === "A" || letter === "B"
          ? "Required column. Answer option text, up to 500 characters."
          : "Optional column. Leave the cell empty when unused.",
      width: 28,
      wrap: true,
    })
  ),
  {
    key: "correct",
    header: "Correct",
    required: true,
    note: 'Required. Letters of the correct option column(s), e.g. "A" or "A,C". Multi questions need at least two.',
    width: 10,
  },
  {
    key: "image",
    header: "Image",
    required: false,
    note: "Optional. Insert a picture into this cell (either Place over Cells or Place in Cell works), or paste an https:// link to one. PNG, JPEG or WebP, up to 5 MB.",
    width: 55,
  },
];

/**
 * Template example rows. The parser recognises an UNMODIFIED example row and
 * skips it (info severity) so uploading the untouched template can never
 * create junk questions. Any edit makes the row real data.
 */
export const EXAMPLE_ROWS: readonly Record<string, string>[] = [
  {
    specialty: "General",
    subject: "Medicine",
    type: "single",
    difficulty: "medium",
    stem: "EXAMPLE - A 58-year-old man presents with crushing central chest pain. ECG shows ST elevation in leads II, III and aVF. Which coronary artery is most likely occluded?",
    explanation:
      "EXAMPLE - The inferior leads (II, III, aVF) localise to the right coronary artery in most patients. Delete this row before importing your own questions.",
    optionA: "Right coronary artery",
    optionB: "Left anterior descending artery",
    optionC: "Left circumflex artery",
    correct: "A",
  },
  {
    specialty: "General",
    subject: "Medicine",
    type: "multi",
    difficulty: "hard",
    stem: "EXAMPLE - Which of the following support a diagnosis of Graves disease? Select all that apply.",
    explanation:
      "EXAMPLE - Exophthalmos and positive TSH-receptor antibodies are both characteristic of Graves disease. Delete this row before importing your own questions.",
    optionA: "Exophthalmos",
    optionB: "Positive TSH-receptor antibodies",
    optionC: "A single hot thyroid nodule",
    correct: "A,B",
  },
  {
    specialty: "General",
    subject: "Medicine",
    type: "osce",
    difficulty: "medium",
    stem: "EXAMPLE - A 24-year-old woman is brought in drowsy with pinpoint pupils and a respiratory rate of 6. State the most likely diagnosis and your immediate management.",
    explanation:
      "EXAMPLE - Opioid toxicity is managed with airway support and titrated naloxone. Delete this row before importing your own questions.",
    modelAnswer:
      "EXAMPLE - Opioid overdose. Immediate management: support airway and breathing (bag-valve-mask ventilation), give IV/IM naloxone 400 micrograms titrated to response, monitor for re-sedation as naloxone wears off.",
  },
];

/**
 * What the server found in a row's Image cell, reduced to something this
 * module can reason about.
 *
 * Metadata only — the picture bytes stay on the server side of the boundary
 * (lib/admin/import-images.ts), so the core stays cheap to run and trivial to
 * unit-test. `sha256` is what commit turns into a content-addressed Storage
 * path, which is why the hash is computed during extraction rather than at
 * upload time.
 */
export type RowImageMeta =
  | { kind: "embedded"; sha256: string; contentType: string; byteLength: number }
  | { kind: "error"; message: string };

/** The image a valid row will end up with, resolved at commit. */
export type RowImageRef =
  | { kind: "embedded"; sha256: string; contentType: string }
  | { kind: "url"; url: string };

export type Severity = "error" | "warning" | "info";

export type ReportLine = {
  /** Spreadsheet row number (header = 1, data starts at 2); null = file-level. */
  row: number | null;
  severity: Severity;
  message: string;
};

export type ValidRow = {
  rowNumber: number;
  /** Resolved display names, post default-fallback — always populated. */
  examName: string;
  specialtyName: string;
  subjectName: string;
  /** Ready for questionSchema/insert. */
  input: QuestionInput;
  /**
   * Image to attach, if any. Deliberately NOT folded into `input.imagePath`:
   * the Storage path does not exist until commit uploads the bytes, and the
   * question type stays mcq_single/mcq_multi either way, so questionSchema
   * has nothing to say about it.
   */
  image?: RowImageRef;
  /** Normalised stem, for duplicate detection against the DB. */
  stemNorm: string;
};

/** Entities to create at commit, each qualified by its full parent chain. */
export type CreationPlan = {
  exams: { name: string }[];
  specialties: { examName: string; name: string }[];
  subjects: { examName: string; specialtyName: string; name: string }[];
};

export type ImportAnalysis = {
  /** File-level problems that prevent any import at all. */
  fileErrors: string[];
  lines: ReportLine[];
  validRows: ValidRow[];
  creationPlan: CreationPlan;
  counts: {
    dataRows: number;
    valid: number;
    errorRows: number;
    warnings: number;
    skipped: number;
    /** Valid rows carrying an image, embedded or by URL. */
    withImages: number;
  };
};

export type TaxonomySnapshot = {
  exams: {
    id: string;
    name: string;
    specialties: {
      id: string;
      name: string;
      subjects: { id: string; name: string }[];
    }[];
  }[];
  /** Display names of the default exam/specialty; null if deleted. */
  defaultExamName: string | null;
  defaultSpecialtyName: string | null;
};

// ── Normalisation helpers ───────────────────────────────────

const NBSP = / /g;

/** Header/name matching: trim, collapse whitespace, casefold, drop NBSP. */
export function normalizeKey(value: string): string {
  return value.replace(NBSP, " ").trim().replace(/\s+/g, " ").toLowerCase();
}

/** Stem comparison for duplicate detection (in-file and against the DB). */
export function normalizeStem(value: string): string {
  return normalizeKey(value);
}

/**
 * Accept an https:// image link, reject everything else.
 *
 * http:// is refused rather than upgraded: the server would be fetching an
 * unauthenticated resource over the wire and pinning it into the question
 * bank forever. Other schemes (file:, data:, gs:) are not fetchable at all.
 */
export function parseImageUrl(value: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(value.trim());
  } catch {
    return null;
  }
  return parsed.protocol === "https:" ? parsed.toString() : null;
}

function truncate(value: string, max: number): string {
  return value.length <= max ? value : `${value.slice(0, max - 1)}…`;
}

// ── Cell coercion ───────────────────────────────────────────

export type CoercedCell = { text: string } | { cellError: string };

/**
 * Turn an exceljs `cell.value` (a plain structural value — no exceljs types
 * needed) into a string, or a cell-level error for the shapes that indicate
 * the sheet will not round-trip faithfully.
 *
 * Never use exceljs's `cell.text`: it silently stringifies error cells to
 * "#N/A", formulas without cached results to "", and Dates to a
 * locale-dependent string.
 *
 * exceljs decodes "_x0000_" in a cell to a real NUL, hence storableText.
 */
export function coerceCellValue(value: unknown): CoercedCell {
  if (value === null || value === undefined) return { text: "" };
  if (typeof value === "string") return { text: storableText(value) };
  if (typeof value === "number") return { text: String(value) };
  if (typeof value === "boolean") return { text: value ? "TRUE" : "FALSE" };

  if (value instanceof Date) {
    return {
      cellError:
        "looks like a date — Excel auto-converted this value. Format the column as Text and re-enter it.",
    };
  }

  if (typeof value === "object") {
    const v = value as Record<string, unknown>;

    if (Array.isArray(v.richText)) {
      return {
        text: storableText(
          (v.richText as { text?: unknown }[])
            .map((run) => (typeof run?.text === "string" ? run.text : ""))
            .join("")
        ),
      };
    }

    if ("hyperlink" in v && "text" in v) {
      return coerceCellValue(v.text);
    }

    if ("formula" in v || "sharedFormula" in v) {
      if (v.result === undefined) {
        return {
          cellError:
            "is a formula with no cached result — open the file in Excel and re-save it.",
        };
      }
      return coerceCellValue(v.result);
    }

    if (typeof v.error === "string") {
      return { cellError: `contains the Excel error ${v.error}.` };
    }
  }

  return { cellError: "has unsupported cell content." };
}

// ── Header mapping ──────────────────────────────────────────

type HeaderMap = Map<string, number>; // column key -> matrix index

function buildHeaderMap(header: unknown[]): {
  map: HeaderMap;
  errors: string[];
} {
  const map: HeaderMap = new Map();
  const errors: string[] = [];
  const byNormalizedHeader = new Map(
    COLUMNS.map((c) => [normalizeKey(c.header), c.key])
  );

  header.forEach((cell, index) => {
    const coerced = coerceCellValue(cell);
    if ("cellError" in coerced) return; // unusable header cell → treated as unknown
    const key = byNormalizedHeader.get(normalizeKey(coerced.text));
    if (!key) return; // unknown column: ignored by design
    if (map.has(key)) {
      errors.push(
        `The column "${COLUMNS.find((c) => c.key === key)!.header}" appears more than once.`
      );
      return;
    }
    map.set(key, index);
  });

  for (const column of COLUMNS) {
    if (column.required && !map.has(column.key)) {
      errors.push(`Missing required column "${column.header}".`);
    }
  }

  return { map, errors };
}

// ── Row parsing ─────────────────────────────────────────────

const TYPE_ALIASES: Record<
  string,
  "mcq_single" | "mcq_multi" | "osce" | "image"
> = {
  single: "mcq_single",
  mcq_single: "mcq_single",
  multi: "mcq_multi",
  mcq_multi: "mcq_multi",
  osce: "osce",
  image: "image",
  image_based: "image",
  "image based": "image",
};

function isExampleRow(
  fields: Map<string, string>,
  headerMap: Map<string, number>
): boolean {
  return EXAMPLE_ROWS.some((example) =>
    COLUMNS.every((column) => {
      // Compare only columns present in THIS sheet: an old template without
      // the Exam/Specialty columns must still have its untouched example
      // rows recognised — otherwise they'd import as junk questions.
      if (!headerMap.has(column.key)) return true;
      const expected = normalizeKey(example[column.key] ?? "");
      const actual = normalizeKey(fields.get(column.key) ?? "");
      return expected === actual;
    })
  );
}

/**
 * Find a row's subject by name, planning whatever is missing when allowed:
 * new specialties and subjects are added to `plan` and announced in `lines`,
 * once each. Shared by the standard and the case-study parser. The exam is
 * never planned: it was chosen on the page.
 */
export function taxonomyResolver(
  taxonomy: TaxonomySnapshot,
  autoCreate: boolean,
  plan: CreationPlan,
  lines: ReportLine[]
) {
  const examsByName = new Map(
    taxonomy.exams.map((e) => [normalizeKey(e.name), e])
  );
  const plannedSpecialties = new Set<string>();
  const plannedSubjects = new Set<string>();

  return (
    row: number,
    examName: string,
    specialtyName: string,
    subjectName: string
  ): { subjectId: string | null; errors: string[] } => {
    const specKey = `${normalizeKey(examName)}::${normalizeKey(specialtyName)}`;
    const subjKey = `${specKey}::${normalizeKey(subjectName)}`;

    const exam = examsByName.get(normalizeKey(examName));
    const specialty = exam?.specialties.find(
      (s) => normalizeKey(s.name) === normalizeKey(specialtyName)
    );
    const subject = specialty?.subjects.find(
      (s) => normalizeKey(s.name) === normalizeKey(subjectName)
    );
    if (subject) return { subjectId: subject.id, errors: [] };

    // Name the FIRST missing level — that's the one to create.
    const refuse = (message: string) => ({ subjectId: null, errors: [message] });
    if (!exam) {
      return refuse(
        `Exam "${examName}" doesn't exist. Open import from that exam's page after creating it.`
      );
    }
    if (!autoCreate) {
      return refuse(
        specialty
          ? `Subject "${subjectName}" doesn't exist under "${examName} › ${specialtyName}". Create it first, or enable auto-create.`
          : `Specialty "${specialtyName}" doesn't exist under "${examName}". Create it first, or enable auto-create.`
      );
    }

    if (!specialty && !plannedSpecialties.has(specKey)) {
      plannedSpecialties.add(specKey);
      plan.specialties.push({ examName, name: specialtyName });
      lines.push({
        row,
        severity: "info",
        message: `Will create specialty "${specialtyName}" under "${examName}".`,
      });
    }
    if (!plannedSubjects.has(subjKey)) {
      plannedSubjects.add(subjKey);
      plan.subjects.push({ examName, specialtyName, name: subjectName });
      lines.push({
        row,
        severity: "info",
        message: `Will create subject "${subjectName}" in "${examName} › ${specialtyName}".`,
      });
    }
    return { subjectId: null, errors: [] };
  };
}

export function parseMatrix(
  input: {
    header: unknown[];
    rows: { rowNumber: number; cells: unknown[]; image?: RowImageMeta }[];
    /** File-level notes from image extraction (pictures outside the column…). */
    imageWarnings?: readonly string[];
  },
  taxonomy: TaxonomySnapshot,
  opts: {
    autoCreateTaxonomy: boolean;
    /** Every row is locked to this exam (chosen on the exam import page). */
    forcedExam: { id: string; name: string };
  }
): ImportAnalysis {
  const lines: ReportLine[] = [];
  const validRows: ValidRow[] = [];
  const creationPlan: CreationPlan = {
    exams: [],
    specialties: [],
    subjects: [],
  };
  const counts = {
    dataRows: 0,
    valid: 0,
    errorRows: 0,
    warnings: 0,
    skipped: 0,
    withImages: 0,
  };

  for (const message of input.imageWarnings ?? []) {
    counts.warnings += 1;
    lines.push({ row: null, severity: "warning", message });
  }

  const { map: headerMap, errors: headerErrors } = buildHeaderMap(input.header);
  if (headerErrors.length > 0) {
    return {
      fileErrors: headerErrors,
      lines,
      validRows,
      creationPlan,
      counts,
    };
  }

  // Taxonomy lookups, casefolded once. All plan keys are FULLY QUALIFIED
  // (exam::specialty::subject) — blank cells fall back to the default names
  // before keying, so identical names under different parents never collide.
  const resolveSubject = taxonomyResolver(
    taxonomy,
    opts.autoCreateTaxonomy,
    creationPlan,
    lines
  );
  const defaultExamNorm =
    taxonomy.defaultExamName === null
      ? null
      : normalizeKey(taxonomy.defaultExamName);
  const stemFirstRow = new Map<string, number>();

  // First pass: coerce + drop blank rows, so the row cap counts real data.
  type PreparedRow = {
    rowNumber: number;
    fields: Map<string, string>;
    cellErrors: string[];
    image?: RowImageMeta;
  };
  const prepared: PreparedRow[] = [];

  for (const row of input.rows) {
    const fields = new Map<string, string>();
    const cellErrors: string[] = [];

    for (const column of COLUMNS) {
      const index = headerMap.get(column.key);
      if (index === undefined) {
        fields.set(column.key, "");
        continue;
      }
      const coerced = coerceCellValue(row.cells[index]);
      if ("cellError" in coerced) {
        // An "Place in Cell" picture IS an error cell (t="e", #VALUE!) with a
        // rich-value pointer alongside — the cell only means anything once
        // the image has been extracted. Reporting the raw #VALUE! would tell
        // an admin their perfectly good picture is a broken formula.
        if (column.key !== "image") {
          cellErrors.push(`${column.header} ${coerced.cellError}`);
        }
        fields.set(column.key, "");
      } else {
        fields.set(column.key, coerced.text.replace(NBSP, " ").trim());
      }
    }

    // Blank = every MAPPED column empty (content in unknown columns ignored).
    // A picture with no text alongside it is NOT blank: dropping it silently
    // would swallow a misplaced image instead of telling anyone.
    const isBlank =
      cellErrors.length === 0 &&
      row.image === undefined &&
      [...fields.values()].every((v) => v === "");
    if (isBlank) continue;

    prepared.push({
      rowNumber: row.rowNumber,
      fields,
      cellErrors,
      image: row.image,
    });
  }

  if (prepared.length > IMPORT_ROW_CAP) {
    return {
      fileErrors: [
        `This file has ${prepared.length} data rows — the limit is ${IMPORT_ROW_CAP} per upload. Split it into smaller files (nothing was imported).`,
      ],
      lines,
      validRows,
      creationPlan,
      counts,
    };
  }

  const imageRowCount = prepared.filter(
    (row) => row.image !== undefined || (row.fields.get("image") ?? "") !== ""
  ).length;
  if (imageRowCount > IMPORT_IMAGE_CAP) {
    return {
      fileErrors: [
        `This file has ${imageRowCount} rows with images — the limit is ${IMPORT_IMAGE_CAP} per upload. Split it into smaller files (nothing was imported).`,
      ],
      lines,
      validRows,
      creationPlan,
      counts,
    };
  }

  for (const { rowNumber, fields, cellErrors, image } of prepared) {
    counts.dataRows += 1;
    const rowErrors: string[] = [...cellErrors];
    const rowWarnings: string[] = [];

    // Untouched template example rows are skipped, never imported.
    if (rowErrors.length === 0 && isExampleRow(fields, headerMap)) {
      counts.skipped += 1;
      lines.push({
        row: rowNumber,
        severity: "info",
        message: "Example row from the template — skipped.",
      });
      continue;
    }

    const subjectName = fields.get("subject") ?? "";
    if (subjectName === "") rowErrors.push("Subject is required.");

    // Exam is chosen on the exam page. Blank / missing Exam → forced exam.
    // A legacy Exam column must match; never invent another exam.
    let examName = fields.get("exam") ?? "";
    let specialtyName = fields.get("specialty") ?? "";
    const forcedNorm = normalizeKey(opts.forcedExam.name);
    if (examName === "") {
      examName = opts.forcedExam.name;
    } else if (normalizeKey(examName) !== forcedNorm) {
      rowErrors.push(
        `Exam must be "${opts.forcedExam.name}" — this import is locked to that exam.`
      );
    }
    if (specialtyName === "" && examName !== "") {
      const isDefaultExam =
        defaultExamNorm !== null && normalizeKey(examName) === defaultExamNorm;
      if (isDefaultExam && taxonomy.defaultSpecialtyName !== null) {
        specialtyName = taxonomy.defaultSpecialtyName;
      } else if (isDefaultExam) {
        rowErrors.push(
          "Specialty is required — the default specialty no longer exists."
        );
      } else {
        // Silently attaching a named exam's rows to the default "General"
        // would scatter content; make the sheet say where it belongs.
        rowErrors.push("Specialty is required when Exam is not the default.");
      }
    }

    // Type
    let type: "mcq_single" | "mcq_multi" | "osce" = "mcq_single";
    const rawType = normalizeKey(fields.get("type") ?? "");
    if (rawType !== "") {
      // Own keys only: "constructor" must read as an unknown type.
      const alias = Object.hasOwn(TYPE_ALIASES, rawType)
        ? TYPE_ALIASES[rawType]
        : undefined;
      if (alias === "image") {
        // An image is orthogonal to the answer shape now: put the picture in
        // the Image column and leave Type saying how many answers are right.
        rowErrors.push(
          'Type "image" is no longer used — leave Type blank or use single/multi/osce, and put the picture in the Image column.'
        );
      } else if (!alias) {
        rowErrors.push(
          `Type "${fields.get("type")}" isn't recognised — use single, multi or osce.`
        );
      } else {
        type = alias;
      }
    }

    // Difficulty
    let difficulty: "easy" | "medium" | "hard" = "medium";
    const rawDifficulty = normalizeKey(fields.get("difficulty") ?? "");
    if (rawDifficulty !== "") {
      if (
        rawDifficulty === "easy" ||
        rawDifficulty === "medium" ||
        rawDifficulty === "hard"
      ) {
        difficulty = rawDifficulty;
      } else {
        rowErrors.push(
          `Difficulty "${fields.get("difficulty")}" isn't recognised — use easy, medium or hard.`
        );
      }
    }

    // Image: an inserted picture, or an https:// link typed in the cell.
    // Never both — that is an admin who changed their mind halfway, and
    // guessing which one they meant is how the wrong figure ships.
    let imageRef: RowImageRef | undefined;
    const imageCellText = fields.get("image") ?? "";
    if (image?.kind === "error") {
      rowErrors.push(`Image: ${image.message}`);
    } else if (image?.kind === "embedded" && imageCellText !== "") {
      rowErrors.push(
        "Image has both a picture and text in the cell — remove one."
      );
    } else if (image?.kind === "embedded") {
      imageRef = {
        kind: "embedded",
        sha256: image.sha256,
        contentType: image.contentType,
      };
    } else if (imageCellText !== "") {
      const url = parseImageUrl(imageCellText);
      if (!url) {
        rowErrors.push(
          `Image must be an inserted picture or an https:// link — "${truncate(imageCellText, 60)}" is neither.`
        );
      } else {
        imageRef = { kind: "url", url };
      }
    }

    // Options by letter (letters are bound to header names, so a reordered
    // or deleted column can never silently shift meaning).
    const optionByLetter = new Map<OptionLetter, string>();
    for (const letter of OPTION_LETTERS) {
      const label = fields.get(`option${letter}`) ?? "";
      if (label !== "") optionByLetter.set(letter, label);
    }

    // Correct letters. OSCE rows have no options and no letter key — their
    // answer key is the Model Answer column, so Correct must stay empty.
    const correctRaw = fields.get("correct") ?? "";
    const correctLetters = new Set<OptionLetter>();
    if (type === "osce") {
      if (correctRaw !== "") {
        rowErrors.push(
          "Correct must be empty for osce rows — the Model Answer column is the answer key."
        );
      }
    } else if (correctRaw === "") {
      rowErrors.push('Correct is required — the letter(s) of the correct option(s), e.g. "A" or "A,C".');
    } else {
      const tokens = correctRaw
        .split(/[\s,;]+/)
        .map((t) => t.trim())
        .filter((t) => t !== "");
      for (const token of tokens) {
        const upper = token.toUpperCase();
        if (!/^[A-H]$/.test(upper)) {
          rowErrors.push(
            `Correct contains "${token}" — use single letters A-H separated by commas.`
          );
          continue;
        }
        const letter = upper as OptionLetter;
        if (!headerMap.has(`option${letter}`)) {
          rowErrors.push(
            `Correct references Option ${letter}, but that column is not in this file.`
          );
          continue;
        }
        if (correctLetters.has(letter)) {
          rowErrors.push(`Correct lists ${letter} more than once.`);
          continue;
        }
        if (!optionByLetter.has(letter)) {
          rowErrors.push(
            `Correct references Option ${letter}, but that cell is empty on this row.`
          );
          continue;
        }
        correctLetters.add(letter);
      }
    }

    // Taxonomy resolution. Only runs once the names above resolved (fallback
    // applied, nothing blank).
    let subjectId: string | null = null;
    if (examName !== "" && specialtyName !== "" && subjectName !== "") {
      const resolved = resolveSubject(rowNumber, examName, specialtyName, subjectName);
      subjectId = resolved.subjectId;
      rowErrors.push(...resolved.errors);
    }

    // Options array in letter order, correctness attached BEFORE compaction.
    const collected = [...optionByLetter.entries()].map(([letter, label]) => ({
      letter,
      label,
      isCorrect: correctLetters.has(letter),
    }));

    const candidate = {
      subjectId: subjectId ?? PLACEHOLDER_SUBJECT_ID,
      type,
      difficulty,
      stem: fields.get("stem") ?? "",
      explanation: fields.get("explanation") ?? "",
      // Always null here — the Storage path is not minted until commit
      // uploads the bytes. `imageRef` on the ValidRow carries the intent, and
      // since the type stays mcq_single/mcq_multi, questionSchema's only rule
      // about imagePath (image_based needs one) never fires.
      imagePath: null,
      isPublished: false,
      options: collected.map(({ label, isCorrect }) => ({ label, isCorrect })),
      // questionSchema enforces the pairing: required (min 10 chars) for
      // osce, must be empty otherwise ("Only OSCE questions take a model
      // answer" surfaces as the row error on a stray value).
      modelAnswer: fields.get("modelAnswer") ?? "",
    };

    // Full schema validation — the same rules the editor enforces.
    if (rowErrors.length === 0) {
      const parsed = questionSchema.safeParse(candidate);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          // Map options.N.* paths back to the sheet's column letter.
          if (issue.path[0] === "options" && typeof issue.path[1] === "number") {
            const letter = collected[issue.path[1]]?.letter;
            rowErrors.push(
              letter ? `Option ${letter}: ${issue.message}` : issue.message
            );
          } else {
            rowErrors.push(issue.message);
          }
        }
      }
    }

    // In-file duplicate stems (warning — still importable).
    const stemNorm = normalizeStem(fields.get("stem") ?? "");
    if (rowErrors.length === 0 && stemNorm !== "") {
      const firstRow = stemFirstRow.get(stemNorm);
      if (firstRow !== undefined) {
        rowWarnings.push(`Duplicate of row ${firstRow} in this file.`);
      } else {
        stemFirstRow.set(stemNorm, rowNumber);
      }
    }

    if (rowErrors.length > 0) {
      counts.errorRows += 1;
      for (const message of rowErrors) {
        lines.push({ row: rowNumber, severity: "error", message });
      }
      continue;
    }

    counts.warnings += rowWarnings.length;
    for (const message of rowWarnings) {
      lines.push({ row: rowNumber, severity: "warning", message });
    }

    counts.valid += 1;
    if (imageRef) counts.withImages += 1;
    validRows.push({
      rowNumber,
      examName,
      specialtyName,
      subjectName,
      input: candidate,
      image: imageRef,
      stemNorm,
    });
  }

  return { fileErrors: [], lines, validRows, creationPlan, counts };
}
