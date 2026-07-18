"use client";

import * as React from "react";
import { ClipboardCheck } from "lucide-react";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import { seed } from "@/lib/data/repo";
import type { CheckIn } from "@/lib/types/domain";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { CheckInFieldInput, CheckInFieldLabel } from "@/components/shared/checkin-field-input";
import { formatDate, relativeTime } from "@/lib/utils";
import { toast } from "sonner";

export default function ClientCheckInsPage() {
  const { clientId } = useSession();
  const [checkIns, setCheckIns] = React.useState<CheckIn[]>(() => repo.getCheckInsForClient(clientId!));
  const [active, setActive] = React.useState<CheckIn | null>(null);
  const [answers, setAnswers] = React.useState<Record<string, string>>({});

  const form = seed.CHECK_IN_FORMS.find((f) => f.id === (active?.formId)) ?? seed.CHECK_IN_FORMS[0]!;

  function openCheckIn(ci: CheckIn) {
    setActive(ci);
    setAnswers({});
  }

  function submit() {
    if (!active) return;
    setCheckIns((prev) => prev.map((c) => (c.id === active.id ? { ...c, submittedAt: new Date().toISOString() } : c)));
    setActive(null);
    toast.success("Check-in submitted", { description: "Your coach will review it soon." });
  }

  return (
    <div className="space-y-4 px-4 pt-5">
      <h1 className="font-display text-xl font-bold">Check-ins</h1>
      <div className="space-y-2.5">
        {checkIns.slice().reverse().map((ci) => (
          <Card key={ci.id}>
            <CardContent className="flex items-center gap-3 p-3.5">
              <span className="flex size-9 items-center justify-center rounded-full bg-secondary"><ClipboardCheck className="size-4" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{ci.formName}</p>
                <p className="text-xs text-muted-foreground">
                  {ci.submittedAt ? `Submitted ${relativeTime(ci.submittedAt)}` : `Due ${formatDate(ci.dueDate, { month: "short", day: "numeric" })}`}
                </p>
              </div>
              {ci.submittedAt ? (
                <Badge variant={ci.reviewedAt ? "secondary" : "info"}>{ci.reviewedAt ? "Reviewed" : "Submitted"}</Badge>
              ) : (
                <Button size="sm" onClick={() => openCheckIn(ci)}>Start</Button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={!!active} onOpenChange={(o) => !o && setActive(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{form.name}</DialogTitle>
            <DialogDescription>Take a minute to reflect on your week — your coach reads every response.</DialogDescription>
          </DialogHeader>
          <div className="space-y-5">
            {form.fields.map((field) => (
              <div key={field.id} className="space-y-2">
                <CheckInFieldLabel field={field} />
                <CheckInFieldInput field={field} value={answers[field.id] ?? ""} onChange={(v) => setAnswers((prev) => ({ ...prev, [field.id]: v }))} />
              </div>
            ))}
          </div>
          <Button size="lg" className="w-full" onClick={submit}>Submit check-in</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
