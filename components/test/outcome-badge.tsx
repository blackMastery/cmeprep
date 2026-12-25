import { Check, Minus, X } from "lucide-react";
import { answerOutcome, type AnswerOutcome, type Points } from "@/lib/credit-core";
import { cn } from "@/lib/utils";

const TONE: Record<AnswerOutcome, string> = {
  correct: "bg-success/10 text-success",
  // Ink on sun: the yellow itself is unreadable as text on a light ground.
  partial: "bg-sun/25 text-foreground",
  incorrect: "bg-destructive/10 text-destructive",
  unanswered: "bg-destructive/10 text-destructive",
  unscored: "bg-secondary text-muted-foreground",
};

/** The graded verdict pill. Icon and words carry it, never colour alone. */
export function OutcomeBadge(props: {
  isCorrect: boolean;
  points?: Points | null;
  answered?: boolean;
  scored?: boolean;
}) {
  const outcome = answerOutcome(props);
  const Icon = {
    correct: Check,
    partial: Minus,
    incorrect: X,
    unanswered: X,
    unscored: Minus,
  }[outcome];

  return (
    <span
      className={cn(
        "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
        TONE[outcome]
      )}
    >
      <Icon className="size-3.5" strokeWidth={3} aria-hidden="true" />
      {outcome === "correct" && "Correct"}
      {outcome === "partial" &&
        `Partly correct · ${props.points!.earned}/${props.points!.possible}`}
      {outcome === "incorrect" && "Incorrect"}
      {outcome === "unanswered" && "Not answered"}
      {outcome === "unscored" && "Not scored"}
    </span>
  );
}
