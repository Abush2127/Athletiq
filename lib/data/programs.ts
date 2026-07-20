import type { Program, Workout, WorkoutExercise } from "@/lib/types/domain";
import { EXERCISE_LIBRARY } from "@/lib/data/exercise-library";
import { dateDaysAgo, dateDaysFromNow } from "@/lib/data/rng";

const byName = (name: string) => {
  const e = EXERCISE_LIBRARY.find((x) => x.name === name);
  if (!e) throw new Error(`Unknown exercise in program seed: ${name}`);
  return e;
};

let weCounter = 0;
function we(partial: Partial<WorkoutExercise> & { exerciseName: string }): WorkoutExercise {
  weCounter += 1;
  const exercise = byName(partial.exerciseName);
  return {
    id: `we_${weCounter}`,
    exerciseId: exercise.id,
    section: partial.section ?? "main",
    groupKey: partial.groupKey,
    groupType: partial.groupType ?? "single",
    orderIndex: partial.orderIndex ?? weCounter,
    sets: partial.sets ?? 3,
    reps: partial.reps ?? "8-10",
    weight: partial.weight,
    durationSeconds: partial.durationSeconds,
    distanceMeters: partial.distanceMeters,
    tempo: partial.tempo,
    restSeconds: partial.restSeconds ?? 90,
    trainerNotes: partial.trainerNotes,
    progressionRule: partial.progressionRule,
    substitutionExerciseIds: partial.substitutionExerciseIds ?? [],
  };
}

let workoutCounter = 0;
function workout(programId: string, name: string, week: number, day: number, dayOffsetFromToday: number, exercises: WorkoutExercise[], notes?: string): Workout {
  workoutCounter += 1;
  return {
    id: `wk_${programId}_${workoutCounter}`,
    programId,
    name,
    weekNumber: week,
    dayNumber: day,
    scheduledDate: dayOffsetFromToday >= 0 ? dateDaysFromNow(dayOffsetFromToday) : dateDaysAgo(-dayOffsetFromToday),
    orderIndex: workoutCounter,
    notes,
    exercises,
  };
}

// ---------------------------------------------------------------------------
// Foundations — Full Body (beginner template, used by trial + new clients)
// ---------------------------------------------------------------------------
function foundationsWorkouts(programId: string, startOffset: number): Workout[] {
  const w: Workout[] = [];
  for (let week = 0; week < 3; week++) {
    w.push(
      workout(programId, "Full Body A", week + 1, 1, startOffset + week * 7, [
        we({ exerciseName: "Goblet Squat", section: "warmup", sets: 2, reps: "10", weight: "Light", restSeconds: 45 }),
        we({ exerciseName: "Goblet Squat", sets: 3, reps: "10-12", weight: "Moderate", restSeconds: 75, trainerNotes: "Focus on depth and a tall chest." }),
        we({ exerciseName: "Push-Up", sets: 3, reps: "8-12", weight: "Bodyweight", restSeconds: 60, substitutionExerciseIds: [byName("Incline Dumbbell Press").id] }),
        we({ exerciseName: "Single-Arm Dumbbell Row", sets: 3, reps: "10-12", weight: "Moderate", restSeconds: 60 }),
        we({ exerciseName: "Plank", sets: 3, durationSeconds: 30, weight: "Bodyweight", restSeconds: 45, section: "cooldown" }),
      ]),
      workout(programId, "Full Body B", week + 1, 2, startOffset + week * 7 + 2, [
        we({ exerciseName: "World's Greatest Stretch", section: "warmup", sets: 1, reps: "5/side", restSeconds: 0 }),
        we({ exerciseName: "Walking Lunge", sets: 3, reps: "10/leg", weight: "Light dumbbells", restSeconds: 60 }),
        we({ exerciseName: "Seated Cable Row", sets: 3, reps: "10-12", weight: "Moderate", restSeconds: 60 }),
        we({ exerciseName: "Dumbbell Shoulder Press", sets: 3, reps: "8-10", weight: "Light-Moderate", restSeconds: 75 }),
        we({ exerciseName: "Dead Bug", sets: 2, reps: "8/side", weight: "Bodyweight", restSeconds: 30, section: "cooldown" }),
      ]),
      workout(programId, "Full Body C", week + 1, 3, startOffset + week * 7 + 4, [
        we({ exerciseName: "Farmer's Carry", section: "warmup", sets: 2, distanceMeters: 20, weight: "Light", restSeconds: 45 }),
        we({ exerciseName: "Bulgarian Split Squat", sets: 3, reps: "8/leg", weight: "Light dumbbells", restSeconds: 75 }),
        we({ exerciseName: "Lat Pulldown", sets: 3, reps: "10-12", weight: "Moderate", restSeconds: 60 }),
        we({ exerciseName: "Dumbbell Bicep Curl", sets: 2, reps: "10-12", weight: "Light", restSeconds: 45, groupKey: "sso1", groupType: "superset" }),
        we({ exerciseName: "Triceps Rope Pushdown", sets: 2, reps: "10-12", weight: "Light", restSeconds: 45, groupKey: "sso1", groupType: "superset" }),
      ])
    );
  }
  return w;
}

// ---------------------------------------------------------------------------
// Hypertrophy Block — Upper/Lower (advanced, Marcus)
// ---------------------------------------------------------------------------
function hypertrophyWorkouts(programId: string, startOffset: number): Workout[] {
  const w: Workout[] = [];
  for (let week = 0; week < 4; week++) {
    const load = week === 3 ? "Deload — 60% of top set" : `Week ${week + 1} — progress load if all reps hit`;
    w.push(
      workout(programId, "Upper — Strength", week + 1, 1, startOffset + week * 7, [
        we({ exerciseName: "Barbell Bench Press", sets: 4, reps: "5", weight: "185 lb", restSeconds: 150, tempo: "3-1-1-0", progressionRule: { type: "increase_weight_on_target_reps", targetReps: 5, increment: "+5 lb" } }),
        we({ exerciseName: "Barbell Bent-Over Row", sets: 4, reps: "6-8", weight: "155 lb", restSeconds: 120 }),
        we({ exerciseName: "Dumbbell Shoulder Press", sets: 3, reps: "8-10", weight: "50 lb", restSeconds: 90 }),
        we({ exerciseName: "Face Pull", sets: 3, reps: "15", weight: "Moderate", restSeconds: 45, section: "cooldown" }),
      ], load),
      workout(programId, "Lower — Strength", week + 1, 2, startOffset + week * 7 + 2, [
        we({ exerciseName: "Barbell Back Squat", sets: 4, reps: "5", weight: "275 lb", restSeconds: 180, progressionRule: { type: "increase_weight_on_target_reps", targetReps: 5, increment: "+10 lb" } }),
        we({ exerciseName: "Romanian Deadlift", sets: 3, reps: "8", weight: "205 lb", restSeconds: 120 }),
        we({ exerciseName: "Hip Thrust", sets: 3, reps: "10", weight: "225 lb", restSeconds: 90 }),
        we({ exerciseName: "Standing Calf Raise", sets: 3, reps: "15", weight: "Moderate", restSeconds: 45, section: "cooldown" }),
      ], load),
      workout(programId, "Upper — Hypertrophy", week + 1, 3, startOffset + week * 7 + 4, [
        we({ exerciseName: "Incline Dumbbell Press", sets: 4, reps: "10-12", weight: "60 lb", restSeconds: 75 }),
        we({ exerciseName: "Lat Pulldown", sets: 4, reps: "10-12", weight: "Moderate-Heavy", restSeconds: 75 }),
        we({ exerciseName: "Dumbbell Bicep Curl", sets: 3, reps: "10-12", weight: "30 lb", restSeconds: 45, groupKey: "u1", groupType: "superset" }),
        we({ exerciseName: "Triceps Rope Pushdown", sets: 3, reps: "10-12", weight: "Moderate", restSeconds: 45, groupKey: "u1", groupType: "superset" }),
      ], load),
      workout(programId, "Lower — Hypertrophy", week + 1, 4, startOffset + week * 7 + 5, [
        we({ exerciseName: "Bulgarian Split Squat", sets: 3, reps: "10/leg", weight: "40 lb dumbbells", restSeconds: 75 }),
        we({ exerciseName: "Hip Thrust", sets: 4, reps: "12", weight: "185 lb", restSeconds: 75 }),
        we({ exerciseName: "Walking Lunge", sets: 3, reps: "12/leg", weight: "35 lb dumbbells", restSeconds: 60 }),
      ], load)
    );
  }
  return w;
}

// ---------------------------------------------------------------------------
// Marathon Base Building (Elena)
// ---------------------------------------------------------------------------
function marathonWorkouts(programId: string, startOffset: number): Workout[] {
  const w: Workout[] = [];
  for (let week = 0; week < 3; week++) {
    w.push(
      workout(programId, "Strength for Runners", week + 1, 1, startOffset + week * 7, [
        we({ exerciseName: "Goblet Squat", sets: 3, reps: "12", weight: "Moderate", restSeconds: 60 }),
        we({ exerciseName: "Single-Arm Dumbbell Row", sets: 3, reps: "12/side", weight: "Moderate", restSeconds: 60 }),
        we({ exerciseName: "Plank", sets: 3, durationSeconds: 45, weight: "Bodyweight", restSeconds: 45 }),
      ]),
      workout(programId, "Tempo Run", week + 1, 2, startOffset + week * 7 + 2, [
        we({ exerciseName: "Rowing Machine (Erg)", section: "warmup", durationSeconds: 300, sets: 1, restSeconds: 0, trainerNotes: "Easy warm-up pace." }),
        we({ exerciseName: "Assault Bike Intervals", sets: 6, durationSeconds: 240, weight: "Tempo effort", restSeconds: 120, trainerNotes: "Sub in outdoor tempo run at marathon-goal pace if weather allows." }),
      ]),
      workout(programId, "Long Run + Mobility", week + 1, 3, startOffset + week * 7 + 5, [
        we({ exerciseName: "World's Greatest Stretch", section: "warmup", sets: 1, reps: "5/side", restSeconds: 0 }),
        we({ exerciseName: "Rowing Machine (Erg)", sets: 1, durationSeconds: 2400, weight: "Conversational pace", restSeconds: 0, trainerNotes: "Long aerobic effort — sub for outdoor long run." }),
      ])
    );
  }
  return w;
}

// ---------------------------------------------------------------------------
// Return-to-Squat Rehab (James — injury-aware, conservative loading)
// ---------------------------------------------------------------------------
function rehabWorkouts(programId: string, startOffset: number): Workout[] {
  const w: Workout[] = [];
  for (let week = 0; week < 2; week++) {
    w.push(
      workout(programId, "Lower-Body Rehab A", week + 1, 1, startOffset + week * 7, [
        we({ exerciseName: "Dead Bug", section: "warmup", sets: 2, reps: "8/side", restSeconds: 30 }),
        we({ exerciseName: "Goblet Squat", sets: 3, reps: "8", weight: "Light — pain-free range only", restSeconds: 90, trainerNotes: "Stop at any pinch or pain. Range of motion over load right now." }),
        we({ exerciseName: "Hip Thrust", sets: 3, reps: "12", weight: "Light-Moderate", restSeconds: 75 }),
      ], "Cleared for light loading by PT — prioritize pain-free range of motion."),
      workout(programId, "Lower-Body Rehab B", week + 1, 2, startOffset + week * 7 + 3, [
        we({ exerciseName: "Farmer's Carry", section: "warmup", sets: 2, distanceMeters: 20, weight: "Light", restSeconds: 45 }),
        we({ exerciseName: "Standing Calf Raise", sets: 3, reps: "15", weight: "Bodyweight", restSeconds: 45 }),
        we({ exerciseName: "Plank", sets: 3, durationSeconds: 30, restSeconds: 45 }),
      ])
    );
  }
  return w;
}

// ---------------------------------------------------------------------------
// Meet Prep — 12 Week Peak (Nina — powerlifting)
// ---------------------------------------------------------------------------
function meetPrepWorkouts(programId: string, startOffset: number): Workout[] {
  const w: Workout[] = [];
  for (let week = 0; week < 3; week++) {
    w.push(
      workout(programId, "Squat Day", week + 1, 1, startOffset + week * 7, [
        we({ exerciseName: "Barbell Back Squat", sets: 5, reps: "3", weight: "315 lb", restSeconds: 210, progressionRule: { type: "increase_weight_on_target_reps", targetReps: 3, increment: "+5 lb" } }),
        we({ exerciseName: "Box Jump", sets: 3, reps: "5", weight: "24in box", restSeconds: 90 }),
        we({ exerciseName: "Plank", sets: 3, durationSeconds: 45, restSeconds: 45, section: "cooldown" }),
      ]),
      workout(programId, "Bench Day", week + 1, 2, startOffset + week * 7 + 2, [
        we({ exerciseName: "Barbell Bench Press", sets: 5, reps: "3", weight: "175 lb", restSeconds: 210, progressionRule: { type: "increase_weight_on_target_reps", targetReps: 3, increment: "+2.5 lb" } }),
        we({ exerciseName: "Barbell Bent-Over Row", sets: 4, reps: "6", weight: "165 lb", restSeconds: 120 }),
        we({ exerciseName: "Face Pull", sets: 3, reps: "15", restSeconds: 45, section: "cooldown" }),
      ]),
      workout(programId, "Deadlift Day", week + 1, 3, startOffset + week * 7 + 4, [
        we({ exerciseName: "Conventional Deadlift", sets: 4, reps: "2", weight: "365 lb", restSeconds: 240, progressionRule: { type: "increase_weight_on_target_reps", targetReps: 2, increment: "+10 lb" } }),
        we({ exerciseName: "Romanian Deadlift", sets: 3, reps: "6", weight: "185 lb", restSeconds: 120 }),
      ])
    );
  }
  return w;
}

// ---------------------------------------------------------------------------
// Postpartum Return-to-Strength (Rachel)
// ---------------------------------------------------------------------------
function postpartumWorkouts(programId: string, startOffset: number): Workout[] {
  const w: Workout[] = [];
  for (let week = 0; week < 2; week++) {
    w.push(
      workout(programId, "Core & Foundation A", week + 1, 1, startOffset + week * 7, [
        we({ exerciseName: "Dead Bug", sets: 3, reps: "8/side", weight: "Bodyweight", restSeconds: 45, trainerNotes: "Breathe out on the extension, keep the low back flat." }),
        we({ exerciseName: "Goblet Squat", sets: 3, reps: "10", weight: "Light", restSeconds: 75 }),
        we({ exerciseName: "Seated Cable Row", sets: 3, reps: "12", weight: "Light-Moderate", restSeconds: 60 }),
      ]),
      workout(programId, "Core & Foundation B", week + 1, 2, startOffset + week * 7 + 3, [
        we({ exerciseName: "Plank", sets: 3, durationSeconds: 20, restSeconds: 45, trainerNotes: "Modify to an incline plank if you feel any doming at the midline." }),
        we({ exerciseName: "Single-Arm Dumbbell Row", sets: 3, reps: "10/side", weight: "Light", restSeconds: 60 }),
        we({ exerciseName: "Walking Lunge", sets: 2, reps: "8/leg", weight: "Bodyweight", restSeconds: 60 }),
      ])
    );
  }
  return w;
}

// ---------------------------------------------------------------------------
// Contest Prep — Phase 2 (Amara — bodybuilding)
// ---------------------------------------------------------------------------
function contestPrepWorkouts(programId: string, startOffset: number): Workout[] {
  const w: Workout[] = [];
  for (let week = 0; week < 3; week++) {
    w.push(
      workout(programId, "Push", week + 1, 1, startOffset + week * 7, [
        we({ exerciseName: "Barbell Bench Press", sets: 4, reps: "8-10", weight: "155 lb", restSeconds: 90 }),
        we({ exerciseName: "Incline Dumbbell Press", sets: 3, reps: "10-12", weight: "50 lb", restSeconds: 75 }),
        we({ exerciseName: "Dumbbell Shoulder Press", sets: 3, reps: "10-12", weight: "35 lb", restSeconds: 75 }),
        we({ exerciseName: "Triceps Rope Pushdown", sets: 3, reps: "12-15", weight: "Moderate", restSeconds: 45 }),
      ]),
      workout(programId, "Pull", week + 1, 2, startOffset + week * 7 + 2, [
        we({ exerciseName: "Lat Pulldown", sets: 4, reps: "10-12", weight: "Heavy", restSeconds: 75 }),
        we({ exerciseName: "Barbell Bent-Over Row", sets: 3, reps: "8-10", weight: "135 lb", restSeconds: 90 }),
        we({ exerciseName: "Face Pull", sets: 3, reps: "15", restSeconds: 45 }),
        we({ exerciseName: "Dumbbell Bicep Curl", sets: 3, reps: "12-15", weight: "25 lb", restSeconds: 45 }),
      ]),
      workout(programId, "Legs", week + 1, 3, startOffset + week * 7 + 4, [
        we({ exerciseName: "Barbell Back Squat", sets: 4, reps: "8-10", weight: "205 lb", restSeconds: 120 }),
        we({ exerciseName: "Hip Thrust", sets: 4, reps: "10-12", weight: "205 lb", restSeconds: 90 }),
        we({ exerciseName: "Walking Lunge", sets: 3, reps: "12/leg", weight: "30 lb dumbbells", restSeconds: 60 }),
        we({ exerciseName: "Standing Calf Raise", sets: 4, reps: "15", restSeconds: 45 }),
      ])
    );
  }
  return w;
}

// ---------------------------------------------------------------------------
// Fat Loss Foundations (Sarah, Chris)
// ---------------------------------------------------------------------------
function fatLossWorkouts(programId: string, startOffset: number): Workout[] {
  const w: Workout[] = [];
  for (let week = 0; week < 3; week++) {
    w.push(
      workout(programId, "Full Body Circuit", week + 1, 1, startOffset + week * 7, [
        we({ exerciseName: "Goblet Squat", sets: 3, reps: "12", weight: "Moderate", restSeconds: 45, groupKey: "c1", groupType: "circuit" }),
        we({ exerciseName: "Push-Up", sets: 3, reps: "10-12", weight: "Bodyweight", restSeconds: 45, groupKey: "c1", groupType: "circuit" }),
        we({ exerciseName: "Kettlebell Swing", sets: 3, reps: "15", weight: "Moderate", restSeconds: 45, groupKey: "c1", groupType: "circuit" }),
        we({ exerciseName: "Plank", sets: 3, durationSeconds: 30, restSeconds: 45, groupKey: "c1", groupType: "circuit" }),
      ], "Circuit style — minimal rest between exercises, rest 60s after the full round."),
      workout(programId, "Conditioning + Upper Body", week + 1, 2, startOffset + week * 7 + 2, [
        we({ exerciseName: "Assault Bike Intervals", section: "warmup", sets: 4, durationSeconds: 60, weight: "Moderate effort", restSeconds: 60 }),
        we({ exerciseName: "Seated Cable Row", sets: 3, reps: "12", weight: "Moderate", restSeconds: 60 }),
        we({ exerciseName: "Dumbbell Shoulder Press", sets: 3, reps: "10-12", weight: "Light-Moderate", restSeconds: 60 }),
      ]),
      workout(programId, "Lower Body + Core", week + 1, 3, startOffset + week * 7 + 4, [
        we({ exerciseName: "Walking Lunge", sets: 3, reps: "10/leg", weight: "Light dumbbells", restSeconds: 60 }),
        we({ exerciseName: "Romanian Deadlift", sets: 3, reps: "10", weight: "Light-Moderate", restSeconds: 75 }),
        we({ exerciseName: "Dead Bug", sets: 3, reps: "8/side", restSeconds: 30 }),
      ])
    );
  }
  return w;
}

interface ProgramBlueprint {
  id: string;
  clientId?: string;
  trainerId?: string;
  name: string;
  description: string;
  isTemplate: boolean;
  status: "draft" | "active" | "archived";
  durationWeeks: number;
  goal: string;
  createdByAI: boolean;
  build: (programId: string, startOffset: number) => Workout[];
  startOffset: number;
}

const BLUEPRINTS: ProgramBlueprint[] = [
  { id: "prog_sarah", clientId: "client_sarah", trainerId: "trainer_jordan", name: "Fat Loss Foundations", description: "12-week fat loss program blending full-body strength with metabolic conditioning.", isTemplate: false, status: "active", durationWeeks: 12, goal: "Lose 15 lb while maintaining strength", createdByAI: false, build: fatLossWorkouts, startOffset: -14 },
  { id: "prog_marcus", clientId: "client_marcus", trainerId: "trainer_jordan", name: "Hypertrophy Block — Upper/Lower", description: "16-week upper/lower split prioritizing squat and bench progression with a built-in deload.", isTemplate: false, status: "active", durationWeeks: 16, goal: "Add 20 lb to squat, build muscle", createdByAI: false, build: hypertrophyWorkouts, startOffset: -21 },
  { id: "prog_priya", clientId: "client_priya", trainerId: "trainer_jordan", name: "Foundations — Full Body", description: "Beginner full-body strength foundation, 3 days/week.", isTemplate: false, status: "active", durationWeeks: 8, goal: "General fitness, more energy", createdByAI: false, build: foundationsWorkouts, startOffset: -21 },
  { id: "prog_tom", clientId: "client_tom", trainerId: "trainer_jordan", name: "Foundations — Full Body", description: "Beginner full-body strength foundation, 3 days/week.", isTemplate: false, status: "active", durationWeeks: 8, goal: "Get back in shape", createdByAI: false, build: foundationsWorkouts, startOffset: -7 },
  { id: "prog_elena", clientId: "client_elena", trainerId: "trainer_jordan", name: "Marathon Base Building", description: "Strength-for-runners plus structured aerobic base building ahead of marathon peak block.", isTemplate: false, status: "active", durationWeeks: 10, goal: "Sub-4-hour marathon", createdByAI: false, build: marathonWorkouts, startOffset: -14 },
  { id: "prog_james", clientId: "client_james", trainerId: "trainer_maya", name: "Return-to-Squat Rehab", description: "Conservative loading progression coordinated with physical therapy clearance.", isTemplate: false, status: "active", durationWeeks: 6, goal: "Return to squatting pain-free", createdByAI: false, build: rehabWorkouts, startOffset: -14 },
  { id: "prog_nina", clientId: "client_nina", trainerId: "trainer_maya", name: "Meet Prep — 12 Week Peak", description: "12-week competition peaking block for the April powerlifting meet.", isTemplate: false, status: "active", durationWeeks: 12, goal: "Total 900 lb at April meet", createdByAI: false, build: meetPrepWorkouts, startOffset: -14 },
  { id: "prog_david", clientId: "client_david", trainerId: "trainer_maya", name: "Foundations — Full Body", description: "Beginner full-body strength foundation, 3 days/week.", isTemplate: false, status: "active", durationWeeks: 8, goal: "Build a consistent training habit", createdByAI: false, build: foundationsWorkouts, startOffset: -21 },
  { id: "prog_rachel", clientId: "client_rachel", trainerId: "trainer_maya", name: "Postpartum Return-to-Strength", description: "Progressive core and full-body strength rebuild, cleared by OB.", isTemplate: false, status: "active", durationWeeks: 8, goal: "Rebuild core & pelvic floor strength", createdByAI: false, build: postpartumWorkouts, startOffset: -10 },
  { id: "prog_chris", clientId: "client_chris", trainerId: "trainer_devon", name: "Fat Loss Foundations", description: "12-week fat loss program blending full-body strength with metabolic conditioning.", isTemplate: false, status: "active", durationWeeks: 12, goal: "Lose 30 lb", createdByAI: false, build: fatLossWorkouts, startOffset: -28 },
  { id: "prog_amara", clientId: "client_amara", trainerId: "trainer_devon", name: "Contest Prep — Phase 2", description: "Push/pull/legs split for the second phase of first bodybuilding show prep.", isTemplate: false, status: "active", durationWeeks: 10, goal: "Prep for first bodybuilding show", createdByAI: false, build: contestPrepWorkouts, startOffset: -14 },
  { id: "prog_liam", clientId: "client_liam", trainerId: "trainer_devon", name: "Foundations — Full Body", description: "Beginner full-body strength foundation, 3 days/week.", isTemplate: false, status: "active", durationWeeks: 8, goal: "Build the habit", createdByAI: false, build: foundationsWorkouts, startOffset: -1 },
  // Self-guided individuals — picked a template from the public library
  // themselves, no owning trainer.
  { id: "prog_alex", clientId: "client_alex", name: "Foundations — Full Body", description: "Beginner-friendly 3x/week full body template, started solo.", isTemplate: false, status: "active", durationWeeks: 8, goal: "Build a consistent home workout habit", createdByAI: false, build: foundationsWorkouts, startOffset: -30 },
  { id: "prog_jamie", clientId: "client_jamie", name: "Upper/Lower Hypertrophy", description: "4-day upper/lower split, started solo.", isTemplate: false, status: "active", durationWeeks: 16, goal: "Build muscle training on my own schedule", createdByAI: false, build: hypertrophyWorkouts, startOffset: -84 },
];

export const PROGRAM_TEMPLATES: Program[] = [
  { id: "tmpl_foundations", trainerId: "trainer_jordan", name: "Foundations — Full Body", description: "Beginner-friendly 3x/week full body template. Great first program for new clients.", isTemplate: true, status: "active", durationWeeks: 8, goal: "General fitness onboarding", createdByAI: false, workouts: foundationsWorkouts("tmpl_foundations", -100) },
  { id: "tmpl_upper_lower", trainerId: "trainer_jordan", name: "Upper/Lower Hypertrophy", description: "4-day upper/lower split for intermediate-advanced lifters chasing size and strength.", isTemplate: true, status: "active", durationWeeks: 16, goal: "Build muscle and strength", createdByAI: false, workouts: hypertrophyWorkouts("tmpl_upper_lower", -100) },
  { id: "tmpl_fat_loss", trainerId: "trainer_jordan", name: "Fat Loss Foundations", description: "Full-body strength + conditioning template for sustainable fat loss.", isTemplate: true, status: "active", durationWeeks: 12, goal: "Fat loss", createdByAI: false, workouts: fatLossWorkouts("tmpl_fat_loss", -100) },
  { id: "tmpl_meet_prep", trainerId: "trainer_maya", name: "Powerlifting Meet Prep", description: "12-week squat/bench/deadlift peaking block.", isTemplate: true, status: "active", durationWeeks: 12, goal: "Competition peaking", createdByAI: false, workouts: meetPrepWorkouts("tmpl_meet_prep", -100) },
];

export const CLIENT_PROGRAMS: Program[] = BLUEPRINTS.filter((b) => b.clientId).map((b) => ({
  id: b.id,
  trainerId: b.trainerId,
  clientId: b.clientId,
  name: b.name,
  description: b.description,
  isTemplate: false,
  status: b.status,
  durationWeeks: b.durationWeeks,
  startDate: dateDaysAgo(-b.startOffset),
  goal: b.goal,
  createdByAI: b.createdByAI,
  workouts: b.build(b.id, b.startOffset),
}));

export function programForClient(clientId: string): Program | undefined {
  return CLIENT_PROGRAMS.find((p) => p.clientId === clientId);
}
