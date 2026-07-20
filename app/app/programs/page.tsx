"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Lock, PlayCircle, Dumbbell, Check, ChevronRight } from "lucide-react";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { formatDate, cn } from "@/lib/utils";
import { toast } from "sonner";

export default function ClientProgramsPage() {
  const { clientId, isIndividual } = useSession();
  const assignedProgram = repo.getProgramForClient(clientId!);
  const [activeProgram, setActiveProgram] = React.useState(assignedProgram);
  const [browseOpen, setBrowseOpen] = React.useState(false);
  const logs = repo.getWorkoutLogsForClient(clientId!);
  const today = new Date().toISOString().slice(0, 10);
  const templates = repo.getProgramTemplates();

  if (!activeProgram) {
    return (
      <div className="space-y-4 px-4 pt-5 text-center">
        <p className="text-sm text-muted-foreground">{isIndividual ? "No program picked yet." : "No program assigned yet — reach out to your coach."}</p>
        {isIndividual && <Button onClick={() => setBrowseOpen(true)}>Browse programs</Button>}
      </div>
    );
  }

  const weeks = Array.from(new Set(activeProgram.workouts.map((w) => w.weekNumber))).sort((a, b) => a - b);

  return (
    <div className="space-y-5 px-4 pt-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-display-black text-xl">{activeProgram.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{activeProgram.description}</p>
        </div>
        {isIndividual && (
          <Button size="sm" variant="outline" className="shrink-0" onClick={() => setBrowseOpen(true)}>Switch</Button>
        )}
      </div>

      {weeks.map((week) => (
        <div key={week}>
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">Week {week}</p>
          <div className="space-y-2">
            {activeProgram.workouts.filter((w) => w.weekNumber === week).sort((a, b) => a.dayNumber - b.dayNumber).map((w) => {
              const log = logs.find((l) => l.workoutId === w.id);
              const isFuture = w.scheduledDate ? w.scheduledDate > today : false;
              const isToday = w.scheduledDate === today;
              const content = (
                <Card className={cn("hover-lift border-2", !isFuture && "hover:border-lime/60")}>
                  <CardContent className="flex items-center gap-3 p-3.5">
                    <span className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-full",
                      log?.status === "completed" ? "bg-success/15 text-success" : isFuture ? "bg-secondary text-muted-foreground" : "bg-lime/20 text-lime-foreground dark:text-lime"
                    )}>
                      {log?.status === "completed" ? <CheckCircle2 className="size-4.5" /> : isFuture ? <Lock className="size-4" /> : <PlayCircle className="size-4.5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{w.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{w.scheduledDate ? formatDate(w.scheduledDate, { weekday: "short", month: "short", day: "numeric" }) : ""} · {w.exercises.length} exercises</p>
                    </div>
                    {isToday && <Badge variant="lime">Today</Badge>}
                    {log?.status === "completed" && <Badge variant="success">Done</Badge>}
                  </CardContent>
                </Card>
              );
              return isFuture ? <div key={w.id}>{content}</div> : <Link key={w.id} href={`/app/workout/${w.id}`}>{content}</Link>;
            })}
          </div>
        </div>
      ))}

      {isIndividual && (
        <Dialog open={browseOpen} onOpenChange={setBrowseOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Browse programs</DialogTitle>
              <DialogDescription>Public template library — switch anytime, your history stays put.</DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              {templates.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    setActiveProgram(t);
                    setBrowseOpen(false);
                    toast.success(`Switched to "${t.name}"`);
                  }}
                  className={cn("flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left transition-colors", activeProgram.id === t.id ? "border-lime bg-lime/10" : "border-border hover:border-foreground/30")}
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-secondary"><Dumbbell className="size-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold">{t.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{t.description}</p>
                    <Badge variant="outline" className="mt-2">{t.durationWeeks} weeks</Badge>
                  </div>
                  {activeProgram.id === t.id ? <Check className="size-5 shrink-0 text-lime-foreground dark:text-lime" /> : <ChevronRight className="size-4 shrink-0 text-muted-foreground" />}
                </button>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
