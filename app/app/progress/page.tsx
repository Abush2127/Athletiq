"use client";

import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import { habitAdherencePercent, workoutCompletionPercent } from "@/lib/data/engagement";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { TrendLineChart } from "@/components/charts/trend-line-chart";
import { Camera, TrendingUp } from "lucide-react";
import { formatDate } from "@/lib/utils";

export default function ClientProgressPage() {
  const { clientId } = useSession();
  const weightEntries = repo.getProgressEntriesForClient(clientId!, "body_weight");
  const workoutPct = workoutCompletionPercent(clientId!);
  const habitPct = habitAdherencePercent(clientId!);
  const logs = repo.getWorkoutLogsForClient(clientId!);
  const prCount = logs.reduce((sum, l) => sum + l.setLogs.filter((s) => s.isPersonalRecord).length, 0);

  return (
    <div className="space-y-5 px-4 pt-5">
      <h1 className="font-display text-xl font-bold">Your progress</h1>

      <div className="grid grid-cols-3 gap-3">
        <StatTile label="Workouts done" value={logs.filter((l) => l.status === "completed").length} />
        <StatTile label="PRs" value={prCount} accent />
        <StatTile label="Adherence" value={`${workoutPct}%`} />
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Body weight</CardTitle></CardHeader>
        <CardContent className="pt-1">
          {weightEntries.length > 1 ? (
            <TrendLineChart data={weightEntries.map((e) => ({ label: formatDate(e.entryDate), value: e.value }))} unit=" lb" height={180} />
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">Log a check-in to start tracking.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 p-4">
          <div>
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">Workout adherence</span>
              <span className="tabular flex items-center gap-1 font-semibold text-lime-foreground dark:text-lime"><TrendingUp className="size-3.5" />{workoutPct}%</span>
            </div>
            <Progress value={workoutPct} className="mt-1.5 h-2" />
          </div>
          <div>
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">Habit adherence (14d)</span>
              <span className="tabular font-semibold">{habitPct}%</span>
            </div>
            <Progress value={habitPct} className="mt-1.5 h-2" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Progress photos</CardTitle></CardHeader>
        <CardContent className="pt-1">
          <div className="grid grid-cols-4 gap-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex aspect-[3/4] items-center justify-center rounded-xl bg-secondary text-muted-foreground"><Camera className="size-4" /></div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function StatTile({ label, value, accent }: { label: string; value: React.ReactNode; accent?: boolean }) {
  return (
    <Card>
      <CardContent className="p-3 text-center">
        <p className={`font-display text-2xl font-bold tabular ${accent ? "text-lime-foreground dark:text-lime" : ""}`}>{value}</p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">{label}</p>
      </CardContent>
    </Card>
  );
}
