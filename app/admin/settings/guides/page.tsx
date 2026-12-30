import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { NewFreeGuideForm } from "@/components/admin/new-free-guide-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireAdmin } from "@/lib/auth";
import { guideLabel, hasUnpublishedChanges } from "@/lib/exam-guides-core";
import { listGuideExams, loadFreeGuideStatuses } from "@/lib/free-guides";
import { policyDate } from "@/lib/site-content-core";

export const metadata: Metadata = { title: "Free guides" };

export default async function AdminFreeGuidesPage() {
  await requireAdmin();
  const [{ ready, rows }, exams] = await Promise.all([
    loadFreeGuideStatuses(),
    listGuideExams(),
  ]);
  const examNames = new Map(exams.map((exam) => [exam.id, exam.name]));
  const now = new Date();
  // Unpublished work first, then the order students see.
  const sorted = [...rows].sort(
    (a, b) =>
      Date.parse(b.first_published_at ?? "9999-01-01") -
        Date.parse(a.first_published_at ?? "9999-01-01") ||
      a.latest_title.localeCompare(b.latest_title)
  );

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-12">
      <Link
        href="/admin/settings"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Settings
      </Link>
      <header className="mb-8">
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          Free guides
        </h1>
        <p className="mt-1 text-muted-foreground">
          Anyone who signs in can read these, with or without a subscription.
          Each exam&apos;s paid guide is under{" "}
          <Link href="/admin/exams" className="underline underline-offset-2">
            Exams
          </Link>
          .
        </p>
      </header>

      {ready ? (
        <NewFreeGuideForm exams={exams} />
      ) : (
        <p role="alert" className="rounded-xl border border-sun/60 bg-sun/15 px-4 py-3 text-sm">
          Guides can&apos;t be saved yet, because the database hasn&apos;t been
          updated for them.
        </p>
      )}

      {sorted.length === 0 ? (
        <Card className="mt-6">
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No free guides yet.
          </CardContent>
        </Card>
      ) : (
        <Card className="mt-6 py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Guide</TableHead>
                <TableHead>Exam</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">First published</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((row) => {
                const status = {
                  latestVersion: row.latest_version,
                  latestState: row.latest_state,
                  live:
                    row.live_version === null
                      ? null
                      : {
                          version: row.live_version,
                          checkedOn: row.live_checked_on ?? "",
                        },
                };
                const label = guideLabel(status, now);
                return (
                  <TableRow key={row.guide_id}>
                    <TableCell className="max-w-72 whitespace-normal">
                      <Link
                        href={`/admin/settings/guides/${row.guide_id}`}
                        className="font-medium hover:underline"
                      >
                        {row.latest_title}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {row.latest_exam_id
                        ? (examNames.get(row.latest_exam_id) ?? "Private exam")
                        : "General"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          label === "Check facts" ? "border-sun/60 bg-sun/15" : undefined
                        }
                      >
                        {label}
                      </Badge>
                      {hasUnpublishedChanges(status) && (
                        <span className="mt-1 block text-xs text-muted-foreground">
                          Unpublished changes
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {row.first_published_at ? policyDate(row.first_published_at) : "Not yet"}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
