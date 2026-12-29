import { Badge } from "@/components/ui/badge";
import type { GuideLabel } from "@/lib/exam-guides-core";
import { cn } from "@/lib/utils";

const TEXT: Record<GuideLabel, string> = {
  "No guide": "No guide",
  Draft: "Guide: draft",
  Published: "Guide: published",
  Unpublished: "Guide: unpublished",
  "Check facts": "Guide: check facts",
};

/** An exam's guide status in the admin lists. */
export function GuideBadge({ label }: { label: GuideLabel }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        label === "Check facts" && "border-sun/60 bg-sun/15",
        label === "No guide" && "text-muted-foreground"
      )}
    >
      {TEXT[label]}
    </Badge>
  );
}
