"use client";

import { useActionState } from "react";
import { Mail } from "lucide-react";
import { askForNewGuideEmails, type OptInState } from "@/app/(app)/guides/actions";
import { Button } from "@/components/ui/button";

/** Shown to people who don't get the "new guide" emails yet. */
export function NewGuideEmails() {
  const [state, action, pending] = useActionState<OptInState, FormData>(
    askForNewGuideEmails,
    null
  );
  if (state?.success) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {state.success}
      </p>
    );
  }
  return (
    <form action={action} className="space-y-1">
      <Button type="submit" variant="outline" size="sm" disabled={pending} aria-busy={pending}>
        <Mail data-icon="inline-start" />
        Email me about new guides
      </Button>
      {state?.error && (
        <p role="alert" className="text-xs text-destructive">
          {state.error}
        </p>
      )}
    </form>
  );
}
