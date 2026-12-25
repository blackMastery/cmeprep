import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isGuideImage } from "@/lib/guide-images";

/**
 * GET /api/guide/images/[name] — one screenshot from the how-to guides.
 *
 * The guides are for signed-in users only, and their screenshots show real
 * questions, so they are checked here too: a file in public/ (or a static
 * import) would be open to anyone with the link.
 */
export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/guide/images/[name]">
) {
  const { name } = await ctx.params;

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  if (user.profile.banned_at) {
    return NextResponse.json({ error: "Account suspended" }, { status: 403 });
  }
  if (!isGuideImage(name)) {
    return NextResponse.json({ error: "Image not found" }, { status: 404 });
  }

  // next.config.ts lists this folder for the deployed function.
  const file = await readFile(
    path.join(process.cwd(), "content", "guide", `${name}.webp`)
  );
  return new NextResponse(new Uint8Array(file), {
    headers: {
      "Content-Type": "image/webp",
      // `private`: a shared cache must not hand it to someone signed out.
      "Cache-Control": "private, max-age=3600",
    },
  });
}
