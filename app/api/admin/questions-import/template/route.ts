import { NextResponse, type NextRequest } from "next/server";
import { requireContentAuthorJson } from "@/lib/admin/content-scope";
import { buildTemplateBuffer } from "@/lib/admin/import";
import { NGN_ADMIN_ONLY, parseImportKind } from "@/lib/admin/import-api";
import { buildNgnTemplateBuffer } from "@/lib/admin/ngn-import";

/** GET /api/admin/questions-import/template?kind=… — the fill-in workbook. */
export async function GET(request: NextRequest) {
  const gate = await requireContentAuthorJson();
  if ("response" in gate) return gate.response;

  const kind = parseImportKind(request.nextUrl.searchParams.get("kind"));
  if (!kind) return NextResponse.json({ error: "Unknown template" }, { status: 400 });
  if (kind === "ngn" && gate.author.scope.kind !== "platform") {
    return NextResponse.json({ error: NGN_ADMIN_ONLY }, { status: 403 });
  }

  const buffer = await (kind === "ngn" ? buildNgnTemplateBuffer() : buildTemplateBuffer());
  const name = kind === "ngn" ? "case-study" : "question";

  return new NextResponse(buffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="cmeprep-${name}-import-template.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
