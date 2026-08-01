"use client";

import { RotateCcw } from "lucide-react";
import { useTransition } from "react";
import { stampStageAction, undoStageAction } from "@/app/proposals/actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const stages = [
  ["viewedAt", "Viewed"],
  ["repliedAt", "Replied"],
  ["interviewAt", "Interview"],
  ["offerAt", "Offer"],
  ["wonAt", "Won"],
  ["lostAt", "Lost"]
] as const;

type StageKey = typeof stages[number][0];

export function StageButtons({ proposalId, values }: { proposalId: string; values: Record<StageKey, Date | null> }) {
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-wrap gap-1">
      {stages.map(([stage, label]) => (
        <form
          key={stage}
          action={(formData) => {
            startTransition(async () => {
              if (values[stage]) {
                await undoStageAction(formData);
              } else {
                await stampStageAction(formData);
              }
            });
          }}
        >
          <input type="hidden" name="proposalId" value={proposalId} />
          <input type="hidden" name="stage" value={stage} />
          <Button type="submit" variant={values[stage] ? "secondary" : "outline"} size="sm" disabled={pending} title={values[stage] ? `Undo ${label}` : `Stamp ${label}`}>
            {values[stage] ? <RotateCcw className="h-3 w-3" /> : null}
            <Badge className="border-0 bg-transparent p-0">{label}</Badge>
          </Button>
        </form>
      ))}
    </div>
  );
}
