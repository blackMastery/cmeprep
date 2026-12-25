"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CASE_SAMPLE } from "@/lib/guide-samples";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CaseChart } from "@/components/test/case-chart";
import { SampleQuestion } from "@/components/guide/sample-question";

/** A made-up case to click through, with the real chart component. */
export function SampleCase() {
  const [index, setIndex] = useState(0);
  const { panels, questions } = CASE_SAMPLE;

  return (
    <div className="space-y-5 rounded-xl border border-dashed border-primary/40 p-4 sm:p-5">
      <Badge variant="outline">
        Sample case · {index + 1} of {questions.length}
      </Badge>

      <CaseChart panels={panels} position={index + 1} />

      {/* All mounted, so going back keeps your answer, as in a test. */}
      {questions.map((sample, i) => (
        <div key={sample.stem} hidden={i !== index}>
          <SampleQuestion id={`case-${i}`} sample={sample} />
        </div>
      ))}

      <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
        <Button
          variant="outline-muted"
          onClick={() => setIndex(index - 1)}
          disabled={index === 0}
        >
          <ChevronLeft data-icon="inline-start" />
          Previous
        </Button>
        <Button
          onClick={() => setIndex(index + 1)}
          disabled={index === questions.length - 1}
        >
          Next
          <ChevronRight data-icon="inline-end" />
        </Button>
      </div>
    </div>
  );
}
