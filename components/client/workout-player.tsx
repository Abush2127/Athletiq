"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { notFound } from "next/navigation";
import {
  X, ChevronDown, Check, Info, Repeat2, Trophy, Timer, PartyPopper, StickyNote,
} from "lucide-react";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import { findExercise } from "@/lib/data/exercise-library";
import type { WorkoutExercise } from "@/lib/types/domain";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { ExerciseVideoPlaceholder } from "@/components/shared/exercise-media";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface SetEntry {
  reps: string;
  weight: string;
  completed: boolean;
}

const RPE_OPTIONS = [
  { value: 6, label: "Easy" },
  { value: 7, label: "Moderate" },
  { value: 8, label: "Hard" },
  { value: 9, label: "Very hard" },
  { value: 10, label: "Max effort" },
];

export function WorkoutPlayer({ workoutId }: { workoutId: string }) {
  const router = useRouter();
  const { clientId } = useSession();
  // Hooks must run unconditionally on every render, so the missing-data
  // guard (below) comes after all hook declarations rather than short-
  // circuiting before them.
  const info = repo.getWorkoutById(workoutId);
  const exercises = info?.workout.exercises ?? [];

  const [openId, setOpenId] = React.useState<string | undefined>(exercises[0]?.id);
  const [sets, setSets] = React.useState<Record<string, SetEntry[]>>(() =>
    Object.fromEntries(exercises.map((we) => [we.id, Array.from({ length: we.sets }, () => ({ reps: "", weight: "", completed: false }))]))
  );
  const [rest, setRest] = React.useState<number | null>(null);
  const [rpe, setRpe] = React.useState<number | null>(null);
  const [notes, setNotes] = React.useState("");
  const [completedScreen, setCompletedScreen] = React.useState(false);
  const [newPRs, setNewPRs] = React.useState<string[]>([]);

  React.useEffect(() => {
    if (rest === null || rest <= 0) return;
    const t = setTimeout(() => setRest((r) => (r === null || r <= 1 ? null : r - 1)), 1000);
    return () => clearTimeout(t);
  }, [rest]);

  if (!info || !clientId) return notFound();
  const { workout } = info;

  const totalSets = Object.values(sets).flat().length;
  const completedSets = Object.values(sets).flat().filter((s) => s.completed).length;
  const progressPct = totalSets === 0 ? 0 : Math.round((completedSets / totalSets) * 100);

  function updateSet(weId: string, idx: number, patch: Partial<SetEntry>) {
    setSets((prev) => ({ ...prev, [weId]: prev[weId]!.map((s, i) => (i === idx ? { ...s, ...patch } : s)) }));
  }

  function completeSet(we: WorkoutExercise, idx: number) {
    const entry = sets[we.id]![idx]!;
    const prevBest = repo.getPreviousSetLogsForExercise(clientId!, we.exerciseId, workoutId);
    const bestWeight = Math.max(0, ...prevBest.map((s) => s.weightUsed ?? 0));
    const isPR = !!entry.weight && parseFloat(entry.weight) > bestWeight && bestWeight > 0;
    updateSet(we.id, idx, { completed: true });
    if (isPR) {
      setNewPRs((prev) => Array.from(new Set([...prev, we.id])));
      toast.success("New personal record! 🎉", { description: `${findExercise(we.exerciseId)?.name} — ${entry.weight} lb` });
    }
    if (idx < we.sets - 1) setRest(we.restSeconds);
  }

  function finishWorkout() {
    setCompletedScreen(true);
  }

  if (completedScreen) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
        <div className="flex size-20 items-center justify-center rounded-full bg-lime/20">
          <PartyPopper className="size-9 text-lime-foreground dark:text-lime" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold">Workout complete!</h1>
          <p className="mt-1 text-sm text-muted-foreground">{completedSets} of {totalSets} sets logged · {workout.name}</p>
        </div>
        {newPRs.length > 0 && (
          <Card className="w-full max-w-sm border-lime/40 bg-lime/10">
            <CardContent className="flex items-center gap-3 p-4 text-left">
              <Trophy className="size-6 shrink-0 text-lime-foreground dark:text-lime" />
              <p className="text-sm">You hit <strong>{newPRs.length} new personal record{newPRs.length > 1 ? "s" : ""}</strong> today. Your coach will be excited to see this!</p>
            </CardContent>
          </Card>
        )}
        <div className="w-full max-w-sm space-y-1.5 text-left">
          <label className="text-xs font-medium text-muted-foreground">How did that feel? (RPE)</label>
          <div className="flex gap-1.5">
            {RPE_OPTIONS.map((o) => (
              <button key={o.value} onClick={() => setRpe(o.value)} className={cn("flex-1 rounded-lg border py-2 text-xs font-medium", rpe === o.value ? "border-lime bg-lime/20" : "border-border")}>
                {o.value}
              </button>
            ))}
          </div>
        </div>
        <Textarea placeholder="Notes for your coach (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} className="max-w-sm" />
        <Button size="lg" className="w-full max-w-sm" onClick={() => router.push("/app")}>Done</Button>
      </div>
    );
  }

  return (
    <div className="space-y-4 px-4 pb-6 pt-4">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="icon" onClick={() => router.push("/app")}><X /></Button>
        <div className="flex-1 px-3">
          <Progress value={progressPct} className="h-2" />
        </div>
        <span className="tabular text-xs font-medium text-muted-foreground">{completedSets}/{totalSets}</span>
      </div>

      <div>
        <h1 className="font-display text-xl font-bold">{workout.name}</h1>
        {workout.notes && <p className="mt-1 text-sm text-muted-foreground">{workout.notes}</p>}
      </div>

      {rest !== null && (
        <div className="sticky top-2 z-20 flex items-center justify-between rounded-2xl bg-primary px-4 py-3 text-primary-foreground shadow-lg">
          <span className="flex items-center gap-2 text-sm font-medium"><Timer className="size-4" /> Rest</span>
          <span className="font-display text-2xl font-bold tabular">{Math.floor(rest / 60)}:{String(rest % 60).padStart(2, "0")}</span>
          <Button size="sm" variant="lime" onClick={() => setRest(null)}>Skip</Button>
        </div>
      )}

      <div className="space-y-3">
        {workout.exercises.map((we) => {
          const exercise = findExercise(we.exerciseId);
          if (!exercise) return null;
          const isOpen = openId === we.id;
          const weSets = sets[we.id]!;
          const doneCount = weSets.filter((s) => s.completed).length;
          const prevSets = repo.getPreviousSetLogsForExercise(clientId, we.exerciseId, workoutId);

          return (
            <Card key={we.id} className={cn(doneCount === weSets.length && "border-success/40")}>
              <button className="flex w-full items-center gap-3 p-4 text-left" onClick={() => setOpenId(isOpen ? undefined : we.id)}>
                <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", doneCount === weSets.length ? "bg-success text-white" : "bg-secondary")}>
                  {doneCount === weSets.length ? <Check className="size-4" /> : <span className="text-xs font-semibold">{doneCount}/{weSets.length}</span>}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{exercise.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{we.sets} sets × {we.reps ?? `${we.durationSeconds}s`} {we.weight ? `· ${we.weight}` : ""}</p>
                </div>
                {we.groupType === "superset" && <Badge variant="info" className="shrink-0 gap-1"><Repeat2 className="size-3" /> Superset</Badge>}
                <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-180")} />
              </button>

              {isOpen && (
                <CardContent className="space-y-4 border-t border-border pt-4">
                  <ExerciseVideoPlaceholder movementPattern={exercise.movementPattern} name={exercise.name} />

                  <details className="rounded-xl bg-secondary p-3 text-sm">
                    <summary className="flex cursor-pointer items-center gap-1.5 font-medium"><Info className="size-3.5" /> Instructions & coaching cues</summary>
                    <p className="mt-2 text-muted-foreground">{exercise.instructions}</p>
                    <ul className="mt-2 space-y-1 text-muted-foreground">
                      {exercise.coachingCues.map((c) => <li key={c}>• {c}</li>)}
                    </ul>
                  </details>

                  {we.trainerNotes && (
                    <div className="flex items-start gap-2 rounded-xl border border-info/30 bg-info/10 p-3 text-sm text-info">
                      <StickyNote className="mt-0.5 size-3.5 shrink-0" /> {we.trainerNotes}
                    </div>
                  )}

                  {prevSets.length > 0 && (
                    <p className="text-xs text-muted-foreground">Last time: {prevSets.map((s) => `${s.weightUsed ?? ""}${s.weightUsed ? "lb" : ""}${s.repsCompleted ? ` × ${s.repsCompleted}` : ""}`).join(", ")}</p>
                  )}

                  <div className="space-y-2">
                    <div className="grid grid-cols-[2rem_1fr_1fr_2.5rem] gap-2 text-[11px] font-medium uppercase text-muted-foreground">
                      <span>Set</span><span>Reps</span><span>Weight</span><span />
                    </div>
                    {weSets.map((s, idx) => (
                      <div key={idx} className="grid grid-cols-[2rem_1fr_1fr_2.5rem] items-center gap-2">
                        <span className="tabular text-sm font-semibold">{idx + 1}</span>
                        <Input inputMode="numeric" placeholder={we.reps ?? "reps"} value={s.reps} onChange={(e) => updateSet(we.id, idx, { reps: e.target.value })} className="h-10" disabled={s.completed} />
                        <Input inputMode="decimal" placeholder={we.weight ?? "lb"} value={s.weight} onChange={(e) => updateSet(we.id, idx, { weight: e.target.value })} className="h-10" disabled={s.completed} />
                        <Button size="icon" variant={s.completed ? "lime" : "outline"} onClick={() => completeSet(we, idx)} disabled={s.completed}>
                          <Check className="size-4" />
                        </Button>
                      </div>
                    ))}
                  </div>

                  <Button variant="ghost" size="sm" className="w-full">
                    <Repeat2 className="size-3.5" /> Substitute this exercise
                  </Button>
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>

      <Button size="lg" className="w-full" onClick={finishWorkout}>Mark workout complete</Button>
    </div>
  );
}
