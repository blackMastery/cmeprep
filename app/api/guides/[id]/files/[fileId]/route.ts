import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getFreeGuideFile } from "@/lib/free-guides";
import { GUIDE_FILE_BUCKET } from "@/lib/storage";
import { createAdminClient } from "@/lib/supabase/admin";
import { uuid } from "@/lib/validation";

/** As for exam documents: long enough to resume a download, short enough that
 * a copied link is worth little. */
const SIGNED_URL_TTL_SEC = 5 * 60;

/**
 * GET /api/guides/[id]/files/[fileId]: download a free guide's file.
 *
 * SECURITY BOUNDARY. Any signed-in account may have it, but only while the
 * published guide lists it (getFreeGuideFile). The exam documents route is the
 * paid one; this never touches that bucket.
 */
export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/guides/[id]/files/[fileId]">
) {
  const { id, fileId } = await ctx.params;

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  if (user.profile.banned_at) {
    return NextResponse.json({ error: "Account suspended" }, { status: 403 });
  }
  if (!uuid().safeParse(id).success || !uuid().safeParse(fileId).success) {
    return NextResponse.json({ error: "Invalid file" }, { status: 400 });
  }

  const file = await getFreeGuideFile(user, id, fileId);
  if (!file) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const { data, error } = await createAdminClient()
    .storage.from(GUIDE_FILE_BUCKET)
    .createSignedUrl(file.path, SIGNED_URL_TTL_SEC, { download: file.name });
  if (error || !data) {
    return NextResponse.json({ error: "Could not open that file." }, { status: 502 });
  }
  return NextResponse.redirect(data.signedUrl, {
    status: 302,
    headers: { "Cache-Control": "no-store" },
  });
}
