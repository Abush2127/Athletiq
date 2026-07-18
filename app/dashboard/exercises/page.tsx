"use client";

import * as React from "react";
import * as repo from "@/lib/data/repo";
import { MOVEMENT_PATTERNS, EQUIPMENT_OPTIONS, MUSCLE_OPTIONS, TRAINING_GOAL_OPTIONS } from "@/lib/data/exercise-library";
import type { Exercise } from "@/lib/types/domain";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ExerciseThumb, ExerciseVideoPlaceholder } from "@/components/shared/exercise-media";
import { Search, Plus, Dumbbell, CheckCircle2, XCircle } from "lucide-react";

export default function ExerciseLibraryPage() {
  const [query, setQuery] = React.useState("");
  const [pattern, setPattern] = React.useState("all");
  const [equipment, setEquipment] = React.useState("all");
  const [difficulty, setDifficulty] = React.useState("all");
  const [muscle, setMuscle] = React.useState("all");
  const [goal, setGoal] = React.useState("all");
  const [selected, setSelected] = React.useState<Exercise | null>(null);
  const [createOpen, setCreateOpen] = React.useState(false);

  const exercises = repo.getExercises({ query, movementPattern: pattern, equipment, difficulty, muscle, trainingGoal: goal });

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Exercise Library</h1>
          <p className="mt-1 text-sm text-muted-foreground">{exercises.length} of {repo.getExercises().length} exercises</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}><Plus /> Create custom exercise</Button>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Search exercises…" className="pl-9" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="flex flex-wrap gap-2">
            <FilterSelect label="Pattern" value={pattern} onChange={setPattern} options={MOVEMENT_PATTERNS as unknown as string[]} />
            <FilterSelect label="Equipment" value={equipment} onChange={setEquipment} options={EQUIPMENT_OPTIONS} />
            <FilterSelect label="Difficulty" value={difficulty} onChange={setDifficulty} options={["beginner", "intermediate", "advanced"]} />
            <FilterSelect label="Muscle" value={muscle} onChange={setMuscle} options={MUSCLE_OPTIONS} />
            <FilterSelect label="Training goal" value={goal} onChange={setGoal} options={TRAINING_GOAL_OPTIONS as unknown as string[]} />
          </div>
        </CardContent>
      </Card>

      {exercises.length === 0 ? (
        <Card><CardContent className="flex flex-col items-center gap-2 p-16 text-center">
          <Dumbbell className="size-8 text-muted-foreground" />
          <p className="font-medium">No exercises match these filters</p>
        </CardContent></Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {exercises.map((ex) => (
            <button key={ex.id} onClick={() => setSelected(ex)} className="text-left">
              <Card className="h-full overflow-hidden transition-colors hover:border-lime/60">
                <ExerciseThumb movementPattern={ex.movementPattern} className="h-32 w-full rounded-none" />
                <CardContent className="p-3.5">
                  <p className="text-sm font-semibold leading-tight">{ex.name}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    <Badge variant="outline" className="capitalize">{ex.difficulty}</Badge>
                    <Badge variant="secondary">{ex.primaryMuscles[0]}</Badge>
                  </div>
                </CardContent>
              </Card>
            </button>
          ))}
        </div>
      )}

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-xl">
          {selected && (
            <>
              <ExerciseVideoPlaceholder movementPattern={selected.movementPattern} name={selected.name} className="-mt-2" />
              <DialogHeader>
                <DialogTitle>{selected.name}</DialogTitle>
                <DialogDescription className="flex flex-wrap gap-1.5 pt-1">
                  <Badge variant="outline" className="capitalize">{selected.difficulty}</Badge>
                  <Badge variant="outline" className="capitalize">{selected.movementPattern}</Badge>
                  {selected.equipment.map((e) => <Badge key={e} variant="secondary">{e}</Badge>)}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 text-sm">
                <div>
                  <p className="font-semibold">Instructions</p>
                  <p className="mt-1 text-muted-foreground">{selected.instructions}</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="flex items-center gap-1.5 font-semibold text-success"><CheckCircle2 className="size-4" /> Coaching cues</p>
                    <ul className="mt-1.5 space-y-1 text-muted-foreground">
                      {selected.coachingCues.map((c) => <li key={c}>• {c}</li>)}
                    </ul>
                  </div>
                  <div>
                    <p className="flex items-center gap-1.5 font-semibold text-destructive"><XCircle className="size-4" /> Common mistakes</p>
                    <ul className="mt-1.5 space-y-1 text-muted-foreground">
                      {selected.commonMistakes.map((c) => <li key={c}>• {c}</li>)}
                    </ul>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="font-semibold">Primary muscles</p>
                    <p className="text-muted-foreground">{selected.primaryMuscles.join(", ")}</p>
                  </div>
                  <div>
                    <p className="font-semibold">Secondary muscles</p>
                    <p className="text-muted-foreground">{selected.secondaryMuscles.join(", ") || "—"}</p>
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create custom exercise</DialogTitle>
            <DialogDescription>Custom exercises are private to your team and available in the workout builder.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Exercise name" />
            <div className="grid grid-cols-2 gap-3">
              <Select><SelectTrigger className="w-full"><SelectValue placeholder="Movement pattern" /></SelectTrigger>
                <SelectContent>{MOVEMENT_PATTERNS.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
              </Select>
              <Select><SelectTrigger className="w-full"><SelectValue placeholder="Difficulty" /></SelectTrigger>
                <SelectContent><SelectItem value="beginner">Beginner</SelectItem><SelectItem value="intermediate">Intermediate</SelectItem><SelectItem value="advanced">Advanced</SelectItem></SelectContent>
              </Select>
            </div>
            <Button className="w-full" onClick={() => setCreateOpen(false)}>Save exercise</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger size="sm" className="w-fit min-w-32 capitalize whitespace-nowrap"><SelectValue placeholder={label} /></SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{label}: All</SelectItem>
        {options.map((o) => <SelectItem key={o} value={o} className="capitalize">{o}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
