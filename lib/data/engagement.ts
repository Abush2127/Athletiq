import type { Client, EngagementCategory } from "@/lib/types/domain";
import { HABITS_BY_CLIENT, CHECK_INS_BY_CLIENT, WORKOUT_LOGS_BY_CLIENT } from "@/lib/data/seed";

export interface EngagementFactor {
  label: string;
  weight: number; // out of 100
  score: number; // 0-100 for this factor
  detail: string;
}

export function habitAdherencePercent(clientId: string, days = 14): number {
  const habits = HABITS_BY_CLIENT[clientId] ?? [];
  if (habits.length === 0) return 0;
  let done = 0;
  let total = 0;
  for (const h of habits) {
    const recent = h.logs.slice(-days);
    done += recent.filter((l) => l.completed).length;
    total += recent.length;
  }
  return total === 0 ? 0 : Math.round((done / total) * 100);
}

export function checkInCompletionPercent(clientId: string): number {
  const checkIns = CHECK_INS_BY_CLIENT[clientId] ?? [];
  if (checkIns.length === 0) return 0;
  const submitted = checkIns.filter((c) => c.submittedAt).length;
  return Math.round((submitted / checkIns.length) * 100);
}

export function workoutCompletionPercent(clientId: string): number {
  const summary = WORKOUT_LOGS_BY_CLIENT[clientId];
  if (!summary || summary.logs.length === 0) return 0;
  const completed = summary.logs.filter((l) => l.status === "completed").length;
  return Math.round((completed / summary.logs.length) * 100);
}

const CATEGORY_LABEL: Record<EngagementCategory, string> = {
  on_track: "On Track",
  needs_attention: "Needs Attention",
  at_risk: "At Risk",
  improving: "Improving",
  ready_for_progression: "Ready for Progression",
};

export function engagementCategoryLabel(cat: EngagementCategory) {
  return CATEGORY_LABEL[cat];
}

export function engagementFactors(client: Client): EngagementFactor[] {
  const workoutPct = workoutCompletionPercent(client.id);
  const checkInPct = checkInCompletionPercent(client.id);
  const habitPct = habitAdherencePercent(client.id);
  const attendancePct = client.status === "paused" ? 40 : Math.min(100, Math.round(client.engagementScore * 1.02));
  const messagingPct = client.engagementScore > 70 ? 85 : client.engagementScore > 40 ? 55 : 25;
  const activityPct = client.engagementScore;

  return [
    { label: "Workout completion", weight: 30, score: workoutPct, detail: `${workoutPct}% of scheduled workouts completed in the last training block.` },
    { label: "Check-in completion", weight: 20, score: checkInPct, detail: `${checkInPct}% of check-ins submitted on time.` },
    { label: "Habit adherence", weight: 15, score: habitPct, detail: `${habitPct}% of tracked daily habits completed over the last 14 days.` },
    { label: "Session attendance", weight: 15, score: attendancePct, detail: `${attendancePct}% attendance rate on scheduled sessions.` },
    { label: "Message engagement", weight: 10, score: messagingPct, detail: `Responsiveness to trainer messages and check-in comments.` },
    { label: "App activity", weight: 10, score: activityPct, detail: `Based on recency and frequency of app opens.` },
  ];
}

export function engagementExplanation(client: Client): string {
  const factors = engagementFactors(client);
  const weakest = [...factors].sort((a, b) => a.score - b.score)[0]!;
  const strongest = [...factors].sort((a, b) => b.score - a.score)[0]!;
  if (client.engagementCategory === "at_risk") {
    return `Score dropped mainly due to low ${weakest.label.toLowerCase()} (${weakest.score}%). Recommend a personal check-in before the next scheduled session.`;
  }
  if (client.engagementCategory === "ready_for_progression") {
    return `Consistently strong ${strongest.label.toLowerCase()} (${strongest.score}%) and steady PRs suggest this client is ready for a program progression.`;
  }
  if (client.engagementCategory === "needs_attention") {
    return `${weakest.label} (${weakest.score}%) is trending down — worth a light-touch nudge before it becomes a bigger gap.`;
  }
  if (client.engagementCategory === "improving") {
    return `Trending upward over the last few weeks, led by improving ${strongest.label.toLowerCase()} (${strongest.score}%).`;
  }
  return `Balanced performance across workouts, check-ins, and habits — steady and consistent.`;
}
