"use client";

import * as React from "react";
import Link from "next/link";
import { Check, ChevronRight, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const CHECKLIST = [
  { label: "Create your professional profile", done: true },
  { label: "Connect Stripe for payments", done: true },
  { label: "Set your weekly availability", done: true },
  { label: "Create your first program", done: true },
  { label: "Invite your first client", done: true },
  { label: "Set up an automation", done: false },
];

const STORAGE_KEY = "forma.onboarding.dismissed";

export function OnboardingChecklist() {
  const [dismissed, setDismissed] = React.useState(true);

  // localStorage isn't available on the server, so this reads after mount
  // rather than during the initial (server-matching) render.
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDismissed(window.localStorage.getItem(STORAGE_KEY) === "1");
  }, []);

  if (dismissed) return null;

  const doneCount = CHECKLIST.filter((c) => c.done).length;
  const pct = Math.round((doneCount / CHECKLIST.length) * 100);

  return (
    <Card className="relative overflow-hidden border-lime/40 bg-lime/5">
      <button
        aria-label="Dismiss"
        className="absolute right-3 top-3 rounded-lg p-1 text-muted-foreground hover:bg-secondary"
        onClick={() => {
          window.localStorage.setItem(STORAGE_KEY, "1");
          setDismissed(true);
        }}
      >
        <X className="size-4" />
      </button>
      <CardContent className="p-5">
        <div className="flex items-center justify-between pr-6">
          <div>
            <p className="text-sm font-semibold">Finish setting up your account</p>
            <p className="text-xs text-muted-foreground">{doneCount} of {CHECKLIST.length} steps complete</p>
          </div>
        </div>
        <Progress value={pct} className="mt-3 h-1.5" />
        <div className="mt-4 grid gap-1.5 sm:grid-cols-2">
          {CHECKLIST.map((item) => (
            <div key={item.label} className={cn("flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm", item.done && "text-muted-foreground line-through")}>
              <span className={cn("flex size-4.5 shrink-0 items-center justify-center rounded-full border", item.done ? "border-success bg-success text-white" : "border-border")}>
                {item.done && <Check className="size-3" />}
              </span>
              {item.label}
            </div>
          ))}
        </div>
        {pct < 100 && (
          <Button size="sm" variant="outline" className="mt-3" asChild>
            <Link href="/onboarding">Continue setup <ChevronRight /></Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
