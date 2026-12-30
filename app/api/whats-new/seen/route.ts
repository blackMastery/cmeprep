import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { featuresSeenSchema } from "@/lib/validation";
import { markFeaturesSeen } from "@/lib/whats-new";

export const runtime = "nodejs";

/**
 * POST /api/whats-new/seen — stop announcing these features to the caller.
 *
 * A route rather than a Server Action: actions run one at a time and would
 * hold up the student's next click, and this fires on page opens.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  if (user.profile.banned_at) {
    return NextResponse.json({ error: "Account suspended" }, { status: 403 });
  }

  const parsed = featuresSeenSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (!(await markFeaturesSeen(user.id, parsed.data.features))) {
    return NextResponse.json({ error: "Could not save" }, { status: 503 });
  }
  return NextResponse.json({ ok: true });
}
