import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { listHierarchy } from "@/lib/admin/taxonomy";
import { NewCaseForm } from "@/components/admin/case-editor";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = { title: "New case study" };

export default async function NewCasePage() {
  const exams = (await listHierarchy()).map(({ id, name }) => ({ id, name }));
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:py-12">
      <div className="mb-6 flex items-center gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/admin/questions/cases">
            <ArrowLeft data-icon="inline-start" />
            Case studies
          </Link>
        </Button>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          New case study
        </h1>
      </div>
      <Card className="[--card-spacing:--spacing(5)]">
        <CardContent>
          <NewCaseForm exams={exams} />
        </CardContent>
      </Card>
    </div>
  );
}
