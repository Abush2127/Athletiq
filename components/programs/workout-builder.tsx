"use client";

import * as React from "react";
import {
  DndContext, DragOverlay, PointerSensor, useSensor, useSensors, closestCenter,
  type DragEndEvent, type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy, arrayMove } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import {
  GripVertical, Trash2, Repeat2, Link2, X, Copy, Save, Users, ChevronDown,
  Search, Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import * as repo from "@/lib/data/repo";
import { findExercise } from "@/lib/data/exercise-library";
import type { Exercise, Program, Workout, WorkoutExercise } from "@/lib/types/domain";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { ExerciseThumb } from "@/components/shared/exercise-media";
import { cn } from "@/lib/utils";

type Section = "warmup" | "main" | "cooldown";
const SECTIONS: { id: Section; label: string }[] = [
  { id: "warmup", label: "Warm-up" },
  { id: "main", label: "Main work" },
  { id: "cooldown", label: "Cooldown" },
];

function cloneWorkouts(workouts: Workout[]): Workout[] {
  return workouts.map((w) => ({ ...w, exercises: w.exercises.map((e) => ({ ...e, substitutionExerciseIds: [...e.substitutionExerciseIds] })) }));
}

let idCounter = 1;
function newId(prefix: string) {
  idCounter += 1;
  return `${prefix}_${Date.now()}_${idCounter}`;
}

export function WorkoutBuilder({ program: initialProgram }: { program: Program }) {
  const [program] = React.useState(initialProgram);
  const [workouts, setWorkouts] = React.useState<Workout[]>(() => cloneWorkouts(initialProgram.workouts));
  const weeks = Array.from(new Set(workouts.map((w) => w.weekNumber))).sort((a, b) => a - b);
  const [weekNumber, setWeekNumber] = React.useState(weeks[0] ?? 1);
  const dayWorkouts = workouts.filter((w) => w.weekNumber === weekNumber).sort((a, b) => a.dayNumber - b.dayNumber);
  const [activeWorkoutId, setActiveWorkoutId] = React.useState(dayWorkouts[0]?.id);
  const currentWorkout = workouts.find((w) => w.id === activeWorkoutId) ?? dayWorkouts[0];

  const [activeDrag, setActiveDrag] = React.useState<Exercise | WorkoutExercise | null>(null);
  const [subDialog, setSubDialog] = React.useState<{ we: WorkoutExercise } | null>(null);
  const [copyDialogOpen, setCopyDialogOpen] = React.useState(false);
  const [libQuery, setLibQuery] = React.useState("");

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const library = repo.getExercises({ query: libQuery });

  function updateWorkout(workoutId: string, fn: (w: Workout) => Workout) {
    setWorkouts((prev) => prev.map((w) => (w.id === workoutId ? fn(w) : w)));
  }

  function insertExercise(exercise: Exercise, section: Section, beforeWeId?: string) {
    if (!currentWorkout) return;
    const we: WorkoutExercise = {
      id: newId("we"),
      exerciseId: exercise.id,
      section,
      groupType: "single",
      orderIndex: 0,
      sets: 3,
      reps: "10",
      restSeconds: 60,
      substitutionExerciseIds: [],
    };
    updateWorkout(currentWorkout.id, (w) => {
      const list = [...w.exercises];
      const insertAt = beforeWeId ? list.findIndex((e) => e.id === beforeWeId) : -1;
      if (insertAt >= 0) list.splice(insertAt, 0, we);
      else {
        // append at the end of the target section block
        let lastIndexOfSection = -1;
        list.forEach((e, i) => { if (e.section === section) lastIndexOfSection = i; });
        list.splice(lastIndexOfSection + 1, 0, we);
      }
      return { ...w, exercises: list };
    });
    toast.success(`${exercise.name} added to ${SECTIONS.find((s) => s.id === section)?.label}`);
  }

  function removeExercise(weId: string) {
    if (!currentWorkout) return;
    updateWorkout(currentWorkout.id, (w) => ({ ...w, exercises: w.exercises.filter((e) => e.id !== weId) }));
  }

  function patchExercise(weId: string, patch: Partial<WorkoutExercise>) {
    if (!currentWorkout) return;
    updateWorkout(currentWorkout.id, (w) => ({ ...w, exercises: w.exercises.map((e) => (e.id === weId ? { ...e, ...patch } : e)) }));
  }

  function duplicateExercise(weId: string) {
    if (!currentWorkout) return;
    updateWorkout(currentWorkout.id, (w) => {
      const idx = w.exercises.findIndex((e) => e.id === weId);
      if (idx < 0) return w;
      const copy = { ...w.exercises[idx]!, id: newId("we") };
      const list = [...w.exercises];
      list.splice(idx + 1, 0, copy);
      return { ...w, exercises: list };
    });
  }

  function toggleGroupWithNext(weId: string) {
    if (!currentWorkout) return;
    updateWorkout(currentWorkout.id, (w) => {
      const list = [...w.exercises];
      const idx = list.findIndex((e) => e.id === weId);
      if (idx < 0 || idx === list.length - 1) return w;
      const current = list[idx]!;
      const next = list[idx + 1]!;
      if (current.groupKey && current.groupKey === next.groupKey) {
        // ungroup
        list[idx] = { ...current, groupKey: undefined, groupType: "single" };
        list[idx + 1] = { ...next, groupKey: undefined, groupType: "single" };
      } else {
        const key = current.groupKey ?? newId("grp");
        list[idx] = { ...current, groupKey: key, groupType: "superset" };
        list[idx + 1] = { ...next, groupKey: key, groupType: "superset" };
      }
      return { ...w, exercises: list };
    });
  }

  function duplicateDay() {
    if (!currentWorkout) return;
    const newWorkout: Workout = {
      ...currentWorkout,
      id: newId("wk"),
      name: `${currentWorkout.name} (Copy)`,
      dayNumber: Math.max(...dayWorkouts.map((w) => w.dayNumber)) + 1,
      exercises: currentWorkout.exercises.map((e) => ({ ...e, id: newId("we") })),
    };
    setWorkouts((prev) => [...prev, newWorkout]);
    setActiveWorkoutId(newWorkout.id);
    toast.success("Day duplicated");
  }

  function handleDragStart(event: DragStartEvent) {
    const id = String(event.active.id);
    if (id.startsWith("lib::")) {
      setActiveDrag(findExercise(id.replace("lib::", "")) ?? null);
    } else if (id.startsWith("we::") && currentWorkout) {
      setActiveDrag(currentWorkout.exercises.find((e) => e.id === id.replace("we::", "")) ?? null);
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveDrag(null);
    const { active, over } = event;
    if (!over || !currentWorkout) return;
    const activeId = String(active.id);
    const overId = String(over.id);

    if (activeId.startsWith("lib::")) {
      const exercise = findExercise(activeId.replace("lib::", ""));
      if (!exercise) return;
      let section: Section = "main";
      let beforeWeId: string | undefined;
      if (overId.startsWith("section::")) section = overId.replace("section::", "") as Section;
      else if (overId.startsWith("we::")) {
        const overWe = currentWorkout.exercises.find((e) => e.id === overId.replace("we::", ""));
        if (overWe) { section = overWe.section; beforeWeId = overWe.id; }
      }
      insertExercise(exercise, section, beforeWeId);
      return;
    }

    if (activeId.startsWith("we::") && overId.startsWith("we::") && activeId !== overId) {
      const fromId = activeId.replace("we::", "");
      const toId = overId.replace("we::", "");
      updateWorkout(currentWorkout.id, (w) => {
        const list = [...w.exercises];
        const fromIdx = list.findIndex((e) => e.id === fromId);
        const toIdx = list.findIndex((e) => e.id === toId);
        if (fromIdx < 0 || toIdx < 0) return w;
        // keep within same section to avoid confusing cross-section reorder
        if (list[fromIdx]!.section !== list[toIdx]!.section) {
          list[fromIdx] = { ...list[fromIdx]!, section: list[toIdx]!.section };
        }
        return { ...w, exercises: arrayMove(list, fromIdx, toIdx) };
      });
    }
  }

  if (!currentWorkout) {
    return <Card><CardContent className="p-10 text-center text-muted-foreground">This program has no workouts yet.</CardContent></Card>;
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="space-y-4">
        <Card>
          <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-xl font-bold">{program.name}</h1>
                {program.isTemplate && <Badge variant="lime">Template</Badge>}
                {program.createdByAI && <Badge variant="info" className="gap-1"><Sparkles className="size-3" /> AI-drafted</Badge>}
              </div>
              <p className="mt-0.5 text-sm text-muted-foreground">{program.description}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => setCopyDialogOpen(true)}><Users /> Copy to client</Button>
              <Button variant="outline" size="sm" onClick={() => toast.success("Saved as reusable template")}><Save /> Save as template</Button>
              <Button size="sm" onClick={() => toast.success("Program saved", { description: "Changes are live for the assigned client." })}>Save changes</Button>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase text-muted-foreground">Week</span>
          {weeks.map((w) => (
            <Button key={w} size="sm" variant={w === weekNumber ? "default" : "outline"} onClick={() => { setWeekNumber(w); const first = workouts.find((x) => x.weekNumber === w); if (first) setActiveWorkoutId(first.id); }}>
              {w}
            </Button>
          ))}
          <span className="mx-2 h-5 w-px bg-border" />
          {dayWorkouts.map((w) => (
            <Button key={w.id} size="sm" variant={w.id === currentWorkout.id ? "lime" : "outline"} onClick={() => setActiveWorkoutId(w.id)}>
              {w.name}
            </Button>
          ))}
          <Button size="icon-sm" variant="ghost" onClick={duplicateDay} title="Duplicate this day"><Copy className="size-3.5" /></Button>
        </div>

        <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
          <Card className="h-fit lg:sticky lg:top-20">
            <CardContent className="space-y-3 p-4">
              <p className="text-sm font-semibold">Exercise library</p>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input value={libQuery} onChange={(e) => setLibQuery(e.target.value)} placeholder="Search…" className="h-8 pl-8 text-sm" />
              </div>
              <p className="text-xs text-muted-foreground">Drag an exercise into a section on the right.</p>
              <div className="max-h-[60vh] space-y-2 overflow-y-auto pr-1">
                {library.slice(0, 30).map((ex) => <LibraryCard key={ex.id} exercise={ex} />)}
              </div>
            </CardContent>
          </Card>

          <div className="space-y-4">
            {currentWorkout.notes && (
              <div className="rounded-xl border border-warning/30 bg-warning/10 px-4 py-2.5 text-sm text-warning">{currentWorkout.notes}</div>
            )}
            {SECTIONS.map((section) => (
              <SectionZone
                key={section.id}
                section={section}
                exercises={currentWorkout.exercises.filter((e) => e.section === section.id)}
                onRemove={removeExercise}
                onPatch={patchExercise}
                onDuplicate={duplicateExercise}
                onGroup={toggleGroupWithNext}
                onSubstitute={(we) => setSubDialog({ we })}
              />
            ))}
          </div>
        </div>
      </div>

      <DragOverlay>
        {activeDrag && "movementPattern" in activeDrag && "name" in activeDrag && (
          <div className="w-64 rounded-xl border border-lime bg-card p-2 shadow-lg">
            <p className="text-sm font-medium">{(activeDrag as Exercise).name}</p>
          </div>
        )}
      </DragOverlay>

      <SubstituteDialog
        open={!!subDialog}
        we={subDialog?.we}
        onClose={() => setSubDialog(null)}
        onSelect={(exerciseId) => {
          if (subDialog) patchExercise(subDialog.we.id, { exerciseId });
          setSubDialog(null);
        }}
      />

      <Dialog open={copyDialogOpen} onOpenChange={setCopyDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Copy this workout to another client</DialogTitle>
            <DialogDescription>Applies the current sets, reps, and exercise order to their program.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {repo.getClients().slice(0, 6).map((c) => (
              <button
                key={c.id}
                className="flex w-full items-center justify-between rounded-xl border border-border p-3 text-left text-sm hover:border-lime"
                onClick={() => { setCopyDialogOpen(false); toast.success(`Copied to ${c.name}`); }}
              >
                {c.name}
                <Copy className="size-3.5 text-muted-foreground" />
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </DndContext>
  );
}

function LibraryCard({ exercise }: { exercise: Exercise }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: `lib::${exercise.id}` });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      style={{ transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined }}
      className={cn("flex cursor-grab items-center gap-2.5 rounded-xl border border-border p-2 active:cursor-grabbing", isDragging && "opacity-40")}
    >
      <ExerciseThumb movementPattern={exercise.movementPattern} className="size-9 shrink-0" iconClassName="size-4" />
      <div className="min-w-0">
        <p className="truncate text-xs font-medium">{exercise.name}</p>
        <p className="truncate text-[10px] text-muted-foreground capitalize">{exercise.equipment[0] ?? "Bodyweight"}</p>
      </div>
    </div>
  );
}

function SectionZone({
  section, exercises, onRemove, onPatch, onDuplicate, onGroup, onSubstitute,
}: {
  section: { id: Section; label: string };
  exercises: WorkoutExercise[];
  onRemove: (id: string) => void;
  onPatch: (id: string, patch: Partial<WorkoutExercise>) => void;
  onDuplicate: (id: string) => void;
  onGroup: (id: string) => void;
  onSubstitute: (we: WorkoutExercise) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `section::${section.id}` });
  return (
    <Card ref={setNodeRef} className={cn(isOver && "ring-2 ring-lime")}>
      <CardContent className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold">{section.label}</p>
          <Badge variant="outline">{exercises.length}</Badge>
        </div>
        {exercises.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border py-6 text-center text-xs text-muted-foreground">Drop an exercise here</div>
        ) : (
          <SortableContext items={exercises.map((e) => `we::${e.id}`)} strategy={verticalListSortingStrategy}>
            <div className="space-y-2">
              {exercises.map((we, i) => (
                <ExerciseRow
                  key={we.id}
                  we={we}
                  isGrouped={!!we.groupKey && we.groupKey === exercises[i + 1]?.groupKey}
                  isGroupedWithPrev={!!we.groupKey && we.groupKey === exercises[i - 1]?.groupKey}
                  onRemove={() => onRemove(we.id)}
                  onPatch={(patch) => onPatch(we.id, patch)}
                  onDuplicate={() => onDuplicate(we.id)}
                  onGroup={() => onGroup(we.id)}
                  onSubstitute={() => onSubstitute(we)}
                />
              ))}
            </div>
          </SortableContext>
        )}
      </CardContent>
    </Card>
  );
}

function ExerciseRow({
  we, isGrouped, isGroupedWithPrev, onRemove, onPatch, onDuplicate, onGroup, onSubstitute,
}: {
  we: WorkoutExercise;
  isGrouped: boolean;
  isGroupedWithPrev: boolean;
  onRemove: () => void;
  onPatch: (patch: Partial<WorkoutExercise>) => void;
  onDuplicate: () => void;
  onGroup: () => void;
  onSubstitute: () => void;
}) {
  const exercise = findExercise(we.exerciseId);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: `we::${we.id}` });
  const [expanded, setExpanded] = React.useState(false);
  const style = { transform: CSS.Transform.toString(transform), transition };

  if (!exercise) return null;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "rounded-xl border bg-card",
        isDragging && "opacity-50 shadow-lg",
        isGrouped || isGroupedWithPrev ? "border-info/50" : "border-border"
      )}
    >
      {isGrouped && <div className="flex items-center gap-1.5 border-b border-info/30 bg-info/10 px-3 py-1 text-[11px] font-medium text-info"><Link2 className="size-3" /> Superset — minimal rest to next exercise</div>}
      <div className="flex items-center gap-2.5 p-2.5">
        <button {...attributes} {...listeners} className="cursor-grab touch-none text-muted-foreground active:cursor-grabbing"><GripVertical className="size-4" /></button>
        <ExerciseThumb movementPattern={exercise.movementPattern} className="size-10 shrink-0" iconClassName="size-4" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{exercise.name}</p>
          <p className="truncate text-xs text-muted-foreground">{we.sets} sets × {we.reps ?? `${we.durationSeconds}s`} {we.weight ? `· ${we.weight}` : ""}</p>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={() => setExpanded((x) => !x)}><ChevronDown className={cn("size-4 transition-transform", expanded && "rotate-180")} /></Button>
      </div>

      {expanded && (
        <div className="space-y-3 border-t border-border p-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <MiniField label="Sets"><Input type="number" value={we.sets} onChange={(e) => onPatch({ sets: Number(e.target.value) })} className="h-8" /></MiniField>
            <MiniField label="Reps"><Input value={we.reps ?? ""} onChange={(e) => onPatch({ reps: e.target.value })} placeholder="8-10" className="h-8" /></MiniField>
            <MiniField label="Weight"><Input value={we.weight ?? ""} onChange={(e) => onPatch({ weight: e.target.value })} placeholder="135 lb" className="h-8" /></MiniField>
            <MiniField label="Tempo"><Input value={we.tempo ?? ""} onChange={(e) => onPatch({ tempo: e.target.value })} placeholder="3-1-1-0" className="h-8" /></MiniField>
            <MiniField label="Rest (sec)"><Input type="number" value={we.restSeconds} onChange={(e) => onPatch({ restSeconds: Number(e.target.value) })} className="h-8" /></MiniField>
            <MiniField label="Duration (sec)"><Input type="number" value={we.durationSeconds ?? ""} onChange={(e) => onPatch({ durationSeconds: Number(e.target.value) || undefined })} className="h-8" /></MiniField>
            <MiniField label="Distance (m)"><Input type="number" value={we.distanceMeters ?? ""} onChange={(e) => onPatch({ distanceMeters: Number(e.target.value) || undefined })} className="h-8" /></MiniField>
            <MiniField label="Progression">
              <Select value={we.progressionRule?.type ?? "none"} onValueChange={(v) => onPatch({ progressionRule: v === "none" ? undefined : { type: v as never, targetReps: 8, increment: "+5 lb" } })}>
                <SelectTrigger className="h-8 w-full text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  <SelectItem value="increase_weight_on_target_reps">+weight at target reps</SelectItem>
                  <SelectItem value="add_rep_weekly">+1 rep weekly</SelectItem>
                  <SelectItem value="deload_volume">Deload volume</SelectItem>
                  <SelectItem value="swap_if_no_equipment">Swap if no equipment</SelectItem>
                </SelectContent>
              </Select>
            </MiniField>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Trainer notes</Label>
            <Input value={we.trainerNotes ?? ""} onChange={(e) => onPatch({ trainerNotes: e.target.value })} placeholder="Cue or reminder for this exercise…" className="h-8" />
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            <Button size="sm" variant="outline" onClick={onGroup}><Repeat2 className="size-3.5" /> {isGrouped ? "Ungroup" : "Group with next"}</Button>
            <Button size="sm" variant="outline" onClick={onSubstitute}><Repeat2 className="size-3.5" /> Substitute</Button>
            <Button size="sm" variant="outline" onClick={onDuplicate}><Copy className="size-3.5" /> Duplicate</Button>
            <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={onRemove}><Trash2 className="size-3.5" /> Remove</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function MiniField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label className="text-[10px] uppercase text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function SubstituteDialog({ open, we, onClose, onSelect }: { open: boolean; we?: WorkoutExercise; onClose: () => void; onSelect: (exerciseId: string) => void }) {
  const current = we ? findExercise(we.exerciseId) : undefined;
  const candidates = current ? repo.getExercises({ movementPattern: current.movementPattern }).filter((e) => e.id !== current.id) : [];
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Substitute exercise</DialogTitle>
          <DialogDescription>Similar movement pattern to {current?.name}, so the training stimulus stays consistent.</DialogDescription>
        </DialogHeader>
        <div className="max-h-80 space-y-2 overflow-y-auto">
          {candidates.map((c) => (
            <button key={c.id} onClick={() => onSelect(c.id)} className="flex w-full items-center gap-3 rounded-xl border border-border p-2.5 text-left hover:border-lime">
              <ExerciseThumb movementPattern={c.movementPattern} className="size-9" iconClassName="size-4" />
              <div>
                <p className="text-sm font-medium">{c.name}</p>
                <p className="text-xs text-muted-foreground">{c.equipment.join(", ")}</p>
              </div>
            </button>
          ))}
        </div>
        <DialogFooter><Button variant="ghost" onClick={onClose}><X className="size-3.5" /> Cancel</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
