import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { HOW_TO_TOPICS } from "@/lib/how-to-topics";
import { HowToIndex } from "@/components/guide/how-to-layout";

export const metadata: Metadata = { title: "How-to guides" };

/** How to use the platform, for signed-in users only (see also the image
 * route, app/api/guide/images/[name]). */
export default async function HowToPage() {
  await requireUser();

  return (
    <HowToIndex
      topics={HOW_TO_TOPICS}
      basePath="/how-to"
      intro="Learn how to use cmeqbank.com. Choose what you need help with."
    />
  );
}
