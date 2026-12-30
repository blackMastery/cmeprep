"use client";

import { useActionState } from "react";
import { Plus } from "lucide-react";
import { createFreeGuide } from "@/app/admin/settings/guides/actions";
import type { AdminState } from "@/app/admin/subjects/actions";
import { ExamSelect } from "@/components/admin/exam-select";
import { AdminSubmit } from "@/components/admin/form-parts";
import { FormMessage } from "@/components/auth/form-parts";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FREE_GUIDE_LIMITS } from "@/lib/free-guides-core";

export function NewFreeGuideForm({
  exams,
}: {
  exams: { id: string; name: string; isActive: boolean }[];
}) {
  const [state, action] = useActionState<AdminState, FormData>(createFreeGuide, null);
  return (
    <Card className="[--card-spacing:--spacing(5)]">
      <CardContent className="space-y-4">
        <h2 className="font-display text-lg">New guide</h2>
        <FormMessage error={state?.error} />
        <form action={action} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="new-guide-title">Title</Label>
              <Input
                id="new-guide-title"
                name="title"
                required
                maxLength={FREE_GUIDE_LIMITS.title}
                placeholder="e.g. How to register for PLAB 1"
                className="h-10"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-guide-exam">Exam</Label>
              <ExamSelect id="new-guide-exam" name="examId" exams={exams} />
            </div>
          </div>
          <AdminSubmit>
            <Plus data-icon="inline-start" />
            Create draft
          </AdminSubmit>
        </form>
      </CardContent>
    </Card>
  );
}
