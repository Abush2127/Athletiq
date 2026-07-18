"use client";

import Link from "next/link";
import { CheckCircle2, Lock, PlayCircle } from "lucide-react";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate, cn } from "@/lib/utils";

export default function ClientProgramsPage() {
  const { clientId } = useSession();
  const program = repo.getProgramForClient(clientId!);
  const logs = repo.getWorkoutLogsForClient(clientId!);
  const today = new Date().toISOString().slice(0, 10);

  if (!program) {
    return <div className="p-6 text-center text-sm text-muted-foreground">No program assigned yet — reach out to your coach.</div>;
  }

  const weeks = Array.from(new Set(program.workouts.map((w) => w.weekNumber))).sort((a, b) => a - b);

  return (
    <div className="space-y-5 px-4 pt-5">
      <div>
        <h1 className="font-display text-xl font-bold">{program.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{program.description}</p>
      </div>

      {weeks.map((week) => (
        <div key={week}>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Week {week}</p>
          <div className="space-y-2">
            {program.workouts.filter((w) => w.weekNumber === week).sort((a, b) => a.dayNumber - b.dayNumber).map((w) => {
              const log = logs.find((l) => l.workoutId === w.id);
              const isFuture = w.scheduledDate ? w.scheduledDate > today : false;
              const isToday = w.scheduledDate === today;
              const content = (
                <Card className={cn("transition-colors", !isFuture && "hover:border-lime/60")}>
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
    </div>
  );
}
