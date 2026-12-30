"use server";

import { requireUser } from "@/lib/auth";
import { optInToNewGuides } from "@/lib/email";
import { createAdminClient } from "@/lib/supabase/admin";

export type OptInState = { error?: string; success?: string } | null;

/** The person asked for "new guide" emails. Turning them off is in Profile and
 * in every email. No revalidate: it would remove the button and its answer. */
export async function askForNewGuideEmails(): Promise<OptInState> {
  const user = await requireUser();
  return (await optInToNewGuides(createAdminClient(), user.id))
    ? { success: "We'll email you about new guides. You can stop this in Profile." }
    : { error: "Could not save that. Try again." };
}
