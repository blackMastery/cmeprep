import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { requireAdminJson } from "@/lib/admin/api-auth";
import { isAdminGuideImage } from "@/lib/guide-images";

/**
 * GET /api/admin/guide/images/[name] — one screenshot from the admin guides.
 *
 * Separate from /api/guide/images, which serves every signed-in user: these
 * show admin screens, including case studies with later chart panels.
 */
export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/admin/guide/images/[name]">
) {
  const auth = await requireAdminJson();
  if ("response" in auth) return auth.response;

  const { name } = await ctx.params;
  if (!isAdminGuideImage(name)) {
    return NextResponse.json({ error: "Image not found" }, { status: 404 });
  }

  // next.config.ts lists this folder for the deployed function.
  const file = await readFile(
    path.join(process.cwd(), "content", "admin-guide", `${name}.webp`)
  );
  return new NextResponse(new Uint8Array(file), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
