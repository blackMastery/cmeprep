import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { ADMIN_HOW_TO_TOPICS } from "@/lib/admin-how-to-topics";
import { HowToIndex } from "@/components/guide/how-to-layout";

export const metadata: Metadata = { title: "How-to guides" };

/** How to use the admin panel (see also the image route,
 * app/api/admin/guide/images/[name]). */
export default async function AdminHowToPage() {
  await requireAdmin();

  return (
    <HowToIndex
      topics={ADMIN_HOW_TO_TOPICS}
      basePath="/admin/how-to"
      intro="Learn how to run cmeqbank.com. Choose what you need to do."
    />
  );
}
