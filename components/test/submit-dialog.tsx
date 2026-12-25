"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export function SubmitDialog({
  unanswered,
  total,
  submitting,
  onConfirm,
  fullWidth = false,
}: {
  unanswered: number;
  total: number;
  submitting: boolean;
  onConfirm: () => void;
  fullWidth?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          size="lg"
          // shrink: buttons don't by default, so beside "Previous" in the
          // phone bar a full-width one ran off the screen.
          className={cn(fullWidth ? "w-full min-w-0 shrink" : "ml-auto")}
          disabled={submitting}
        >
          Submit test
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">
            Submit your test?
          </DialogTitle>
          <DialogDescription>
            You won&apos;t be able to change your answers after this.
          </DialogDescription>
        </DialogHeader>

        {unanswered > 0 && (
          <div className="flex items-start gap-2.5 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              <strong className="font-semibold">
                {unanswered} of {total}
              </strong>{" "}
              {/* "questions" agrees with the TOTAL, not the unanswered count:
                  "1 of 10 question is" was wrong at exactly one left. */}
              questions {unanswered === 1 ? "is" : "are"} still unanswered.
              Unanswered questions are marked incorrect.
            </span>
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          <DialogClose asChild>
            <Button variant="outline-muted">Keep working</Button>
          </DialogClose>
          <Button onClick={onConfirm} disabled={submitting}>
            {submitting ? "Submitting…" : "Submit test"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
