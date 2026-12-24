import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCaseForEdit } from "@/lib/admin/cases";
import { uuid } from "@/lib/validation";
import { CaseEditor } from "@/components/admin/case-editor";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Edit case study" };

export default async function EditCasePage(
  props: PageProps<"/admin/questions/cases/[id]">
) {
  const id = uuid().safeParse((await props.params).id);
  const record = id.success ? await getCaseForEdit(id.data) : null;
  if (!record) notFound();

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:py-12">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/admin/questions/cases">
            <ArrowLeft data-icon="inline-start" />
            Case studies
          </Link>
        </Button>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          {record.study.ref}
        </h1>
      </div>
      <CaseEditor record={record} />
    </div>
  );
}
