import type {
  AppNotification, Client, ProgressEntry, PriorityFeedItem, WorkoutLog,
} from "@/lib/types/domain";
import { CLIENT_SEEDS, GYM_ADMIN_USER, PRIMARY_TRAINER, TEAM, TRAINERS } from "@/lib/data/people";
import { CLIENT_PROGRAMS, PROGRAM_TEMPLATES, programForClient } from "@/lib/data/programs";
import { EXERCISE_LIBRARY } from "@/lib/data/exercise-library";
import { WEEKLY_CHECKIN_FORM, NUTRITION_ONLY_FORM, buildWeeklyCheckIns } from "@/lib/data/seed-checkins";
import { habitsForClient } from "@/lib/data/seed-habits";
import { buildWorkoutLogs } from "@/lib/data/seed-logs";
import { APPOINTMENTS, CONVERSATIONS, SAVED_REPLIES } from "@/lib/data/seed-comms";
import { AUTOMATIONS, DISCOUNT_CODES, LEADS, PACKAGES, PAYMENTS, SUBSCRIPTIONS } from "@/lib/data/seed-business";
import { CLIENT_FILES, CLIENT_NOTES } from "@/lib/data/seed-notes";
import { dateDaysAgo, isoDaysAgo, makeRng } from "@/lib/data/rng";

const rng = makeRng(101);

// ---------------------------------------------------------------------------
// Per-client behavioral profile drives every downstream number so the demo
// tells one coherent story instead of contradicting itself between screens.
// ---------------------------------------------------------------------------
interface ClientProfile {
  engagementScore: number;
  engagementCategory: Client["engagementCategory"];
  adherenceRate: number; // workout completion probability
  prChance: number;
  habitAdherence: number;
  startWeight: number;
  weightTrendPerWeek: number; // positive = losing weight over time
  checkInWeeksBack: number;
  missRecentCheckIn?: boolean;
  overdueCurrentCheckIn?: boolean;
}

const PROFILES: Record<string, ClientProfile> = {
  client_sarah: { engagementScore: 88, engagementCategory: "on_track", adherenceRate: 0.9, prChance: 0.05, habitAdherence: 0.82, startWeight: 168, weightTrendPerWeek: 0.6, checkInWeeksBack: 5 },
  client_marcus: { engagementScore: 96, engagementCategory: "ready_for_progression", adherenceRate: 0.96, prChance: 0.14, habitAdherence: 0.9, startWeight: 189, weightTrendPerWeek: -0.3, checkInWeeksBack: 6 },
  client_priya: { engagementScore: 38, engagementCategory: "at_risk", adherenceRate: 0.35, prChance: 0.02, habitAdherence: 0.3, startWeight: 152, weightTrendPerWeek: 0.1, checkInWeeksBack: 4, missRecentCheckIn: true, overdueCurrentCheckIn: true },
  client_tom: { engagementScore: 70, engagementCategory: "improving", adherenceRate: 0.85, prChance: 0.03, habitAdherence: 0.6, startWeight: 205, weightTrendPerWeek: 0.4, checkInWeeksBack: 1 },
  client_elena: { engagementScore: 84, engagementCategory: "improving", adherenceRate: 0.88, prChance: 0.04, habitAdherence: 0.85, startWeight: 138, weightTrendPerWeek: -0.1, checkInWeeksBack: 5 },
  client_james: { engagementScore: 52, engagementCategory: "needs_attention", adherenceRate: 0.5, prChance: 0.0, habitAdherence: 0.5, startWeight: 196, weightTrendPerWeek: 0, checkInWeeksBack: 3, overdueCurrentCheckIn: true },
  client_nina: { engagementScore: 97, engagementCategory: "on_track", adherenceRate: 0.98, prChance: 0.18, habitAdherence: 0.93, startWeight: 165, weightTrendPerWeek: -0.05, checkInWeeksBack: 8 },
  client_david: { engagementScore: 58, engagementCategory: "needs_attention", adherenceRate: 0.55, prChance: 0.02, habitAdherence: 0.45, startWeight: 221, weightTrendPerWeek: 0.5, checkInWeeksBack: 4, missRecentCheckIn: true },
  client_rachel: { engagementScore: 85, engagementCategory: "on_track", adherenceRate: 0.87, prChance: 0.03, habitAdherence: 0.8, startWeight: 148, weightTrendPerWeek: 0.2, checkInWeeksBack: 3 },
  client_chris: { engagementScore: 21, engagementCategory: "at_risk", adherenceRate: 0.15, prChance: 0.0, habitAdherence: 0.2, startWeight: 244, weightTrendPerWeek: -0.2, checkInWeeksBack: 4, missRecentCheckIn: true, overdueCurrentCheckIn: true },
  client_amara: { engagementScore: 92, engagementCategory: "ready_for_progression", adherenceRate: 0.95, prChance: 0.1, habitAdherence: 0.88, startWeight: 142, weightTrendPerWeek: -0.4, checkInWeeksBack: 6 },
  client_liam: { engagementScore: 63, engagementCategory: "improving", adherenceRate: 0.8, prChance: 0.0, habitAdherence: 0.5, startWeight: 212, weightTrendPerWeek: 0.1, checkInWeeksBack: 0 },
  client_alex: { engagementScore: 79, engagementCategory: "on_track", adherenceRate: 0.82, prChance: 0.04, habitAdherence: 0.7, startWeight: 191, weightTrendPerWeek: 0.3, checkInWeeksBack: 4 },
  client_jamie: { engagementScore: 90, engagementCategory: "ready_for_progression", adherenceRate: 0.93, prChance: 0.12, habitAdherence: 0.86, startWeight: 158, weightTrendPerWeek: -0.15, checkInWeeksBack: 6 },
};

export const CLIENTS: Client[] = CLIENT_SEEDS.map(({ client }) => {
  const profile = PROFILES[client.id]!;
  return { ...client, engagementScore: profile.engagementScore, engagementCategory: profile.engagementCategory };
});

export const ALL_USERS = [GYM_ADMIN_USER, ...TRAINERS.map((t) => t.user), ...CLIENT_SEEDS.map((c) => c.user)];

// ---------------------------------------------------------------------------
// Workout logs (built from each client's assigned program)
// ---------------------------------------------------------------------------
interface ClientLogSummary {
  clientId: string;
  logs: WorkoutLog[];
  prCount: number;
  missedCount: number;
  lastCompletedAt?: string;
}

export const WORKOUT_LOGS_BY_CLIENT: Record<string, ClientLogSummary> = {};
for (const seed of CLIENT_SEEDS) {
  const program = programForClient(seed.client.id);
  const profile = PROFILES[seed.client.id]!;
  if (!program) continue;
  const result = buildWorkoutLogs(program, seed.client.id, profile.adherenceRate, profile.prChance);
  WORKOUT_LOGS_BY_CLIENT[seed.client.id] = { clientId: seed.client.id, ...result };
}

export const ALL_WORKOUT_LOGS: WorkoutLog[] = Object.values(WORKOUT_LOGS_BY_CLIENT).flatMap((s) => s.logs);

// ---------------------------------------------------------------------------
// Progress entries: body weight (weekly), measurements (biweekly), recovery
// ---------------------------------------------------------------------------
export const PROGRESS_ENTRIES: ProgressEntry[] = [];
let progressCounter = 0;
for (const seed of CLIENT_SEEDS) {
  const profile = PROFILES[seed.client.id]!;
  const weeks = Math.max(profile.checkInWeeksBack, 4);
  for (let w = weeks; w >= 0; w--) {
    progressCounter += 1;
    const weight = Math.round((profile.startWeight - profile.weightTrendPerWeek * (weeks - w)) * 10) / 10;
    PROGRESS_ENTRIES.push({
      id: `pe_${progressCounter}`,
      clientId: seed.client.id,
      entryDate: dateDaysAgo(w * 7),
      metric: "body_weight",
      value: weight,
      unit: "lb",
    });
    if (w % 2 === 0) {
      progressCounter += 1;
      PROGRESS_ENTRIES.push({
        id: `pe_${progressCounter}`,
        clientId: seed.client.id,
        entryDate: dateDaysAgo(w * 7),
        metric: "waist",
        value: Math.round((36 - (weeks - w) * 0.15) * 10) / 10,
        unit: "in",
      });
    }
  }
  // recovery / mood / energy trend, weekly
  for (let w = weeks; w >= 0; w--) {
    progressCounter += 1;
    PROGRESS_ENTRIES.push({
      id: `pe_${progressCounter}`,
      clientId: seed.client.id,
      entryDate: dateDaysAgo(w * 7),
      metric: "energy",
      value: Math.max(3, Math.min(10, Math.round(profile.engagementScore / 12 + rng.int(-1, 1)))),
      unit: "score",
    });
  }
}

// Cardio-specific metric for Elena (marathon training)
for (let w = 8; w >= 0; w--) {
  progressCounter += 1;
  PROGRESS_ENTRIES.push({
    id: `pe_cardio_${progressCounter}`,
    clientId: "client_elena",
    entryDate: dateDaysAgo(w * 7),
    metric: "five_k_time_seconds",
    value: 1560 - (8 - w) * 6,
    unit: "sec",
  });
}

// ---------------------------------------------------------------------------
// Check-ins
// ---------------------------------------------------------------------------
export const CHECK_IN_FORMS = [WEEKLY_CHECKIN_FORM, NUTRITION_ONLY_FORM];

export const CHECK_INS_BY_CLIENT: Record<string, ReturnType<typeof buildWeeklyCheckIns>> = {};
for (const seed of CLIENT_SEEDS) {
  const profile = PROFILES[seed.client.id]!;
  CHECK_INS_BY_CLIENT[seed.client.id] = buildWeeklyCheckIns(seed.client.id, profile.checkInWeeksBack, {
    startWeight: profile.startWeight,
    weightTrendPerWeek: profile.weightTrendPerWeek,
    missRecent: profile.missRecentCheckIn,
    overdueCurrent: profile.overdueCurrentCheckIn,
  });
}
export const ALL_CHECK_INS = Object.values(CHECK_INS_BY_CLIENT).flat();

// ---------------------------------------------------------------------------
// Habits
// ---------------------------------------------------------------------------
export const HABITS_BY_CLIENT: Record<string, ReturnType<typeof habitsForClient>> = {};
for (const seed of CLIENT_SEEDS) {
  const profile = PROFILES[seed.client.id]!;
  HABITS_BY_CLIENT[seed.client.id] = habitsForClient(seed.client.id, profile.habitAdherence);
}
export const ALL_HABITS = Object.values(HABITS_BY_CLIENT).flat();

// ---------------------------------------------------------------------------
// Notifications + priority feed, derived from the data above
// ---------------------------------------------------------------------------
function clientById(id: string) {
  return CLIENTS.find((c) => c.id === id)!;
}

export const PRIORITY_FEED: PriorityFeedItem[] = [];

for (const seed of CLIENT_SEEDS) {
  const client = clientById(seed.client.id);
  const summary = WORKOUT_LOGS_BY_CLIENT[client.id];
  const profile = PROFILES[client.id]!;

  if (summary && summary.missedCount >= 2 && profile.adherenceRate < 0.7) {
    PRIORITY_FEED.push({
      id: `feed_missed_${client.id}`,
      type: "missed_workout",
      severity: "warning",
      clientId: client.id,
      clientName: client.name,
      title: `${client.name} missed ${summary.missedCount} workouts recently`,
      description: `Adherence has dropped this cycle. Consider a quick check-in to see what's getting in the way.`,
      createdAt: isoDaysAgo(1, 8),
      actionLabel: "Message client",
      actionHref: `/dashboard/messages?client=${client.id}`,
    });
  }

  if (summary && summary.prCount > 0) {
    PRIORITY_FEED.push({
      id: `feed_pr_${client.id}`,
      type: "personal_record",
      severity: "success",
      clientId: client.id,
      clientName: client.name,
      title: `${client.name} hit a new personal record`,
      description: `${summary.prCount} PR${summary.prCount > 1 ? "s" : ""} logged this training block. A quick shout-out goes a long way.`,
      createdAt: summary.lastCompletedAt ?? isoDaysAgo(2),
      actionLabel: "Send congrats",
      actionHref: `/dashboard/messages?client=${client.id}`,
    });
  }

  const checkIns = CHECK_INS_BY_CLIENT[client.id] ?? [];
  const latestSubmitted = [...checkIns].reverse().find((c) => c.submittedAt && !c.reviewedAt);
  if (latestSubmitted) {
    PRIORITY_FEED.push({
      id: `feed_checkin_${client.id}`,
      type: "check_in_submitted",
      severity: "info",
      clientId: client.id,
      clientName: client.name,
      title: `${client.name} submitted a check-in`,
      description: `Weekly check-in is ready for review.`,
      createdAt: latestSubmitted.submittedAt!,
      actionLabel: "Review check-in",
      actionHref: `/dashboard/checkins?client=${client.id}`,
    });
  }
  const overdue = checkIns.find((c) => !c.submittedAt && new Date(c.dueDate) <= new Date());
  if (overdue && profile.overdueCurrentCheckIn) {
    PRIORITY_FEED.push({
      id: `feed_overdue_${client.id}`,
      type: "missed_workout",
      severity: "warning",
      clientId: client.id,
      clientName: client.name,
      title: `${client.name}'s check-in is overdue`,
      description: `Due ${overdue.dueDate}, not yet submitted.`,
      createdAt: isoDaysAgo(0, 7),
      actionLabel: "Send reminder",
      actionHref: `/dashboard/checkins?client=${client.id}`,
    });
  }

  const lastActive = seed.user.lastActiveAt ? new Date(seed.user.lastActiveAt) : undefined;
  if (lastActive && (Date.now() - lastActive.getTime()) / 86400000 >= 5) {
    const days = Math.floor((Date.now() - lastActive.getTime()) / 86400000);
    PRIORITY_FEED.push({
      id: `feed_inactive_${client.id}`,
      type: "inactive",
      severity: "danger",
      clientId: client.id,
      clientName: client.name,
      title: `${client.name} hasn't opened the app in ${days} days`,
      description: `Last activity ${days} days ago. Engagement score has dropped to ${client.engagementScore}.`,
      createdAt: isoDaysAgo(0, 6),
      actionLabel: "Reach out",
      actionHref: `/dashboard/clients/${client.id}`,
    });
  }
}

for (const payment of PAYMENTS) {
  if (payment.status === "failed") {
    PRIORITY_FEED.push({
      id: `feed_payment_${payment.id}`,
      type: "payment_failed",
      severity: "danger",
      clientId: payment.clientId,
      clientName: payment.clientName,
      title: `Payment failed for ${payment.clientName}`,
      description: payment.failureReason ?? "Card declined.",
      createdAt: payment.createdAt,
      actionLabel: "View billing",
      actionHref: `/dashboard/payments`,
    });
  }
}

PRIORITY_FEED.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

export const NOTIFICATIONS: AppNotification[] = PRIORITY_FEED.slice(0, 12).map((f, i) => ({
  id: `notif_${i}`,
  userId: PRIMARY_TRAINER.user.id,
  category: f.type === "missed_workout" ? "workout" : f.type === "check_in_submitted" ? "check_in" : f.type === "personal_record" ? "pr" : f.type === "payment_failed" ? "payment" : "at_risk",
  title: f.title,
  body: f.description,
  link: f.actionHref,
  readAt: i > 4 ? f.createdAt : undefined,
  createdAt: f.createdAt,
}));

export {
  GYM_ADMIN_USER, TEAM, TRAINERS, PRIMARY_TRAINER, CLIENT_SEEDS,
  CLIENT_PROGRAMS, PROGRAM_TEMPLATES, programForClient,
  EXERCISE_LIBRARY,
  APPOINTMENTS, CONVERSATIONS, SAVED_REPLIES,
  AUTOMATIONS, DISCOUNT_CODES, LEADS, PACKAGES, PAYMENTS, SUBSCRIPTIONS,
  CLIENT_NOTES, CLIENT_FILES,
};
