import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import { listCases } from "@/lib/admin/cases";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = { title: "Case studies" };

export default async function CasesPage() {
  const cases = await listCases();
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-12">
      <Button variant="ghost" size="sm" asChild className="mb-4">
        <Link href="/admin/questions">
          <ArrowLeft data-icon="inline-start" />
          Questions
        </Link>
      </Button>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            Case studies
          </h1>
          <p className="mt-1 text-muted-foreground">
            Six questions that share one patient chart. To upload several at
            once, open the exam and choose Import questions.
          </p>
        </div>
        <Button size="lg" asChild>
          <Link href="/admin/questions/cases/new">
            <Plus data-icon="inline-start" />
            New case study
          </Link>
        </Button>
      </header>

      {cases.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            No case studies yet.
          </CardContent>
        </Card>
      ) : (
        <ul className="space-y-3">
          {cases.map((c) => (
            <li key={c.id}>
              <Link
                href={`/admin/questions/cases/${c.id}`}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
              >
                <span className="min-w-0 flex-1 basis-64">
                  <span className="block font-medium">
                    {c.ref} · {c.title}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {c.examName} · {c.itemCount} of 6 questions
                  </span>
                </span>
                <Badge variant={c.isPublished ? "default" : "secondary"}>
                  {c.isPublished ? "Published" : "Draft"}
                </Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
