import type { Program, SetLog, WorkoutLog } from "@/lib/types/domain";
import { isoDaysAgo, makeRng } from "@/lib/data/rng";

const rng = makeRng(23);

function parseWeight(weight?: string): number | undefined {
  if (!weight) return undefined;
  const match = weight.match(/(\d+(\.\d+)?)/);
  return match ? parseFloat(match[1]!) : undefined;
}

function parseRepsTarget(reps?: string): number {
  if (!reps) return 10;
  const match = reps.match(/(\d+)/);
  return match ? parseInt(match[1]!, 10) : 10;
}

let logCounter = 0;
let setCounter = 0;

export function buildWorkoutLogs(program: Program, clientId: string, adherenceRate: number, prChance: number): { logs: WorkoutLog[]; prCount: number; missedCount: number; lastCompletedAt?: string } {
  const logs: WorkoutLog[] = [];
  let prCount = 0;
  let missedCount = 0;
  let lastCompletedAt: string | undefined;
  const today = new Date();
  today.setHours(23, 59, 59, 999);

  for (const workout of program.workouts) {
    if (!workout.scheduledDate) continue;
    const scheduled = new Date(workout.scheduledDate);
    if (scheduled > today) continue; // future workout, not logged yet

    logCounter += 1;
    const willComplete = rng.float() < adherenceRate;
    const status = willComplete ? "completed" : rng.float() < 0.5 ? "skipped" : "not_started";
    const setLogs: SetLog[] = [];

    if (status === "completed") {
      for (const we of workout.exercises) {
        const targetReps = parseRepsTarget(we.reps);
        const baseWeight = parseWeight(we.weight);
        for (let s = 1; s <= we.sets; s++) {
          setCounter += 1;
          const isLastSet = s === we.sets;
          const isPR = we.section === "main" && isLastSet && rng.float() < prChance;
          if (isPR) prCount += 1;
          setLogs.push({
            id: `sl_${logCounter}_${setCounter}`,
            workoutExerciseId: we.id,
            setNumber: s,
            repsCompleted: we.durationSeconds ? undefined : Math.max(1, targetReps + rng.int(-1, isPR ? 3 : 1)),
            weightUsed: baseWeight ? Math.round((baseWeight + (isPR ? rng.int(5, 15) : 0)) * 10) / 10 : undefined,
            durationSeconds: we.durationSeconds,
            distanceMeters: we.distanceMeters,
            isPersonalRecord: isPR,
            completed: true,
          });
        }
      }
    }

    const completedAt = status === "completed" ? isoDaysAgo(Math.round((today.getTime() - scheduled.getTime()) / 86400000), rng.int(6, 20)) : undefined;
    if (completedAt && (!lastCompletedAt || completedAt > lastCompletedAt)) lastCompletedAt = completedAt;
    if (status !== "completed") missedCount += 1;

    logs.push({
      id: `wl_${logCounter}`,
      workoutId: workout.id,
      clientId,
      status,
      startedAt: completedAt,
      completedAt,
      perceivedExertion: status === "completed" ? rng.int(5, 9) : undefined,
      clientNotes: status === "completed" && rng.float() < 0.2 ? "Felt great today, energy was high." : undefined,
      setLogs,
    });
  }

  return { logs, prCount, missedCount, lastCompletedAt };
}
