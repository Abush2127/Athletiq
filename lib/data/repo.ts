import * as seed from "@/lib/data/seed";
import { EXERCISE_LIBRARY } from "@/lib/data/exercise-library";
import type { Exercise } from "@/lib/types/domain";

// ---------------------------------------------------------------------------
// A thin, synchronous "repository" layer over the in-memory demo dataset.
// UI code should only ever import from here (never from lib/data/seed-*
// directly) so swapping this file's internals for real Supabase queries
// later doesn't touch a single component.
// ---------------------------------------------------------------------------

export function getTeam() {
  return seed.TEAM;
}

export function getGymAdmin() {
  return seed.GYM_ADMIN_USER;
}

export function getTrainers() {
  return seed.TRAINERS;
}

export function getTrainer(trainerId: string | undefined) {
  if (!trainerId) return undefined;
  return seed.TRAINERS.find((t) => t.profile.id === trainerId);
}

export function getPrimaryTrainer() {
  return seed.PRIMARY_TRAINER;
}

// Returns coached clients only — i.e. everyone who has a trainer_id, which
// excludes self-guided individuals. Pass a trainerId to scope to one
// trainer's roster, or omit it for every coached client across the gym
// (used by the gym-admin views). Use getIndividualClients() for the
// self-guided roster instead.
export function getClients(trainerId?: string) {
  return trainerId
    ? seed.CLIENTS.filter((c) => c.trainerId === trainerId)
    : seed.CLIENTS.filter((c) => !!c.trainerId);
}

export function getIndividualClients() {
  return seed.CLIENTS.filter((c) => !c.trainerId);
}

// Truly unfiltered — coached and self-guided alike. Only for identity
// lookups (e.g. resolving the signed-in session's client record) where
// trainer/individual shouldn't matter.
export function getAnyClient(predicate: (c: (typeof seed.CLIENTS)[number]) => boolean) {
  return seed.CLIENTS.find(predicate);
}

export function getClient(clientId: string) {
  return seed.CLIENTS.find((c) => c.id === clientId);
}

export function getClientUser(clientId: string) {
  const client = getClient(clientId);
  return client ? seed.ALL_USERS.find((u) => u.id === client.userId) : undefined;
}

export function getUserByEmail(email: string) {
  return seed.ALL_USERS.find((u) => u.email.toLowerCase() === email.toLowerCase());
}

export function getUser(userId: string) {
  return seed.ALL_USERS.find((u) => u.id === userId);
}

export function getProgramTemplates(trainerId?: string) {
  return trainerId ? seed.PROGRAM_TEMPLATES.filter((p) => p.trainerId === trainerId) : seed.PROGRAM_TEMPLATES;
}

export function getClientPrograms(trainerId?: string) {
  return trainerId ? seed.CLIENT_PROGRAMS.filter((p) => p.trainerId === trainerId) : seed.CLIENT_PROGRAMS;
}

export function getProgram(programId: string) {
  return [...seed.PROGRAM_TEMPLATES, ...seed.CLIENT_PROGRAMS].find((p) => p.id === programId);
}

export function getWorkoutById(workoutId: string) {
  for (const program of [...seed.PROGRAM_TEMPLATES, ...seed.CLIENT_PROGRAMS]) {
    const workout = program.workouts.find((w) => w.id === workoutId);
    if (workout) return { workout, program };
  }
  return undefined;
}

export function getPreviousSetLogsForExercise(clientId: string, exerciseId: string, excludeWorkoutId?: string) {
  const logs = getWorkoutLogsForClient(clientId)
    .filter((l) => l.status === "completed" && l.workoutId !== excludeWorkoutId && l.completedAt)
    .sort((a, b) => (b.completedAt! < a.completedAt! ? -1 : 1));
  for (const log of logs) {
    const workoutInfo = getWorkoutById(log.workoutId);
    const we = workoutInfo?.workout.exercises.find((e) => e.exerciseId === exerciseId);
    if (we) {
      const sets = log.setLogs.filter((s) => s.workoutExerciseId === we.id);
      if (sets.length) return sets;
    }
  }
  return [];
}

export function getProgramForClient(clientId: string) {
  return seed.programForClient(clientId);
}

export interface ExerciseFilters {
  query?: string;
  movementPattern?: string;
  equipment?: string;
  difficulty?: string;
  muscle?: string;
  trainingGoal?: string;
}

export function getExercises(filters: ExerciseFilters = {}): Exercise[] {
  return EXERCISE_LIBRARY.filter((e) => {
    if (filters.query && !e.name.toLowerCase().includes(filters.query.toLowerCase())) return false;
    if (filters.movementPattern && filters.movementPattern !== "all" && e.movementPattern !== filters.movementPattern) return false;
    if (filters.equipment && filters.equipment !== "all" && !e.equipment.includes(filters.equipment)) return false;
    if (filters.difficulty && filters.difficulty !== "all" && e.difficulty !== filters.difficulty) return false;
    if (filters.muscle && filters.muscle !== "all" && !e.primaryMuscles.includes(filters.muscle) && !e.secondaryMuscles.includes(filters.muscle)) return false;
    if (filters.trainingGoal && filters.trainingGoal !== "all" && !e.trainingGoal.includes(filters.trainingGoal)) return false;
    return true;
  });
}

export function getExercise(exerciseId: string) {
  return EXERCISE_LIBRARY.find((e) => e.id === exerciseId);
}

export function getWorkoutLogsForClient(clientId: string) {
  return seed.WORKOUT_LOGS_BY_CLIENT[clientId]?.logs ?? [];
}

export function getWorkoutLog(clientId: string, workoutId: string) {
  return getWorkoutLogsForClient(clientId).find((l) => l.workoutId === workoutId);
}

export function getTodayWorkoutForClient(clientId: string) {
  const program = getProgramForClient(clientId);
  if (!program) return undefined;
  const todayStr = new Date().toISOString().slice(0, 10);
  const upcoming = program.workouts
    .filter((w) => w.scheduledDate)
    .sort((a, b) => (a.scheduledDate! < b.scheduledDate! ? -1 : 1));
  return (
    upcoming.find((w) => w.scheduledDate === todayStr) ??
    upcoming.find((w) => w.scheduledDate! >= todayStr) ??
    upcoming[upcoming.length - 1]
  );
}

export function getCheckInsForClient(clientId: string) {
  return seed.CHECK_INS_BY_CLIENT[clientId] ?? [];
}

export function getPendingCheckIns(trainerId: string) {
  const clientIds = new Set(getClients(trainerId).map((c) => c.id));
  return seed.ALL_CHECK_INS.filter((c) => clientIds.has(c.clientId) && c.submittedAt && !c.reviewedAt);
}

export function getCheckInForms(trainerId?: string) {
  return trainerId ? seed.CHECK_IN_FORMS.filter((f) => f.trainerId === trainerId) : seed.CHECK_IN_FORMS;
}

export function getHabitsForClient(clientId: string) {
  return seed.HABITS_BY_CLIENT[clientId] ?? [];
}

export function getConversations(trainerId: string) {
  return seed.CONVERSATIONS.filter((c) => c.trainerId === trainerId).sort((a, b) => (a.lastMessageAt < b.lastMessageAt ? 1 : -1));
}

export function getConversationForClient(clientId: string) {
  return seed.CONVERSATIONS.find((c) => c.clientId === clientId);
}

export function getConversation(conversationId: string) {
  return seed.CONVERSATIONS.find((c) => c.id === conversationId);
}

export function getSavedReplies(trainerId: string) {
  return seed.SAVED_REPLIES.filter((r) => r.trainerId === trainerId);
}

export function getAppointments(trainerId: string) {
  return seed.APPOINTMENTS.filter((a) => a.trainerId === trainerId).sort((a, b) => (a.startsAt < b.startsAt ? -1 : 1));
}

export function getAppointmentsForClient(clientId: string) {
  return seed.APPOINTMENTS.filter((a) => a.clientId === clientId).sort((a, b) => (a.startsAt < b.startsAt ? -1 : 1));
}

export function getTodaysAppointments(trainerId: string) {
  const today = new Date().toISOString().slice(0, 10);
  return getAppointments(trainerId).filter((a) => a.startsAt.slice(0, 10) === today);
}

export function getPackages(trainerId: string) {
  return seed.PACKAGES.filter((p) => p.trainerId === trainerId);
}

export function getDiscountCodes(trainerId: string) {
  return seed.DISCOUNT_CODES.filter((d) => d.trainerId === trainerId);
}

export function getSubscriptionsForTrainer(trainerId: string) {
  const clientIds = new Set(getClients(trainerId).map((c) => c.id));
  return seed.SUBSCRIPTIONS.filter((s) => clientIds.has(s.clientId));
}

export function getSubscriptionForClient(clientId: string) {
  return seed.SUBSCRIPTIONS.find((s) => s.clientId === clientId);
}

export function getPayments(trainerId: string) {
  const clientIds = new Set(getClients(trainerId).map((c) => c.id));
  return seed.PAYMENTS.filter((p) => clientIds.has(p.clientId)).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function getPaymentsForClient(clientId: string) {
  return seed.PAYMENTS.filter((p) => p.clientId === clientId).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function getLeads(trainerId: string) {
  return seed.LEADS.filter((l) => l.trainerId === trainerId);
}

export function getAutomations(trainerId: string) {
  return seed.AUTOMATIONS.filter((a) => a.trainerId === trainerId);
}

export function getPriorityFeed(trainerId: string) {
  const clientIds = new Set(getClients(trainerId).map((c) => c.id));
  return seed.PRIORITY_FEED.filter((f) => clientIds.has(f.clientId));
}

export function getNotifications(userId: string) {
  return seed.NOTIFICATIONS.filter((n) => n.userId === userId);
}

export function getNotesForClient(clientId: string) {
  return seed.CLIENT_NOTES.filter((n) => n.clientId === clientId).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function getFilesForClient(clientId: string) {
  return seed.CLIENT_FILES.filter((f) => f.clientId === clientId).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function getProgressEntriesForClient(clientId: string, metric?: string) {
  const entries = seed.PROGRESS_ENTRIES.filter((p) => p.clientId === clientId);
  return metric ? entries.filter((p) => p.metric === metric) : entries;
}

export { seed };
