"use client";

import Link from "next/link";
import {
  Users, CalendarCheck, ClipboardCheck, TrendingDown, ShieldAlert, DollarSign,
  CreditCard, Trophy, UserPlus, Dumbbell, ClipboardPlus, Sparkles,
} from "lucide-react";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import * as analytics from "@/lib/data/analytics";
import { StatCard } from "@/components/dashboard/stat-card";
import { PriorityFeed } from "@/components/dashboard/priority-feed";
import { TodaysSchedule } from "@/components/dashboard/todays-schedule";
import { ClientEngagementTable } from "@/components/dashboard/client-engagement-table";
import { OnboardingChecklist } from "@/components/dashboard/onboarding-checklist";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, initials, relativeTime } from "@/lib/utils";

export default function DashboardPage() {
  const { user, trainerId } = useSession();
  const tid = trainerId ?? "trainer_jordan";

  const clients = repo.getClients(tid);
  const activeClients = clients.filter((c) => c.status === "active").length;
  const todaysAppointments = repo.getTodaysAppointments(tid);
  const pendingCheckIns = repo.getPendingCheckIns(tid);
  const missedWorkouts = clients.reduce((sum, c) => sum + (repo.seed.WORKOUT_LOGS_BY_CLIENT[c.id]?.missedCount ?? 0), 0);
  const atRiskClients = clients.filter((c) => c.engagementCategory === "at_risk");
  const mrrCents = analytics.computeMRRCents(tid);
  const failedCents = analytics.computeFailedPaymentsCents(tid);
  const upcomingCents = analytics.computeUpcomingPaymentsCents(tid);
  const priorityFeed = repo.getPriorityFeed(tid);
  const recentPRs = clients
    .map((c) => ({ client: c, prCount: repo.seed.WORKOUT_LOGS_BY_CLIENT[c.id]?.prCount ?? 0, lastCompletedAt: repo.seed.WORKOUT_LOGS_BY_CLIENT[c.id]?.lastCompletedAt }))
    .filter((x) => x.prCount > 0)
    .sort((a, b) => (b.lastCompletedAt ?? "").localeCompare(a.lastCompletedAt ?? ""));

  const greeting = new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 18 ? "Good afternoon" : "Good evening";
  const firstName = user.fullName.split(" ")[0];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{greeting}, {firstName}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(new Date())} · {todaysAppointments.length} session{todaysAppointments.length === 1 ? "" : "s"} today
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild><Link href="/dashboard/clients?invite=1"><UserPlus /> Invite client</Link></Button>
          <Button variant="outline" size="sm" asChild><Link href="/dashboard/programs/builder"><Dumbbell /> New program</Link></Button>
          <Button variant="outline" size="sm" asChild><Link href="/dashboard/checkins?create=1"><ClipboardPlus /> New check-in</Link></Button>
          <Button size="sm" asChild><Link href="/dashboard/ai-assistant"><Sparkles /> Ask AI</Link></Button>
        </div>
      </div>

      <OnboardingChecklist />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <StatCard label="Active clients" value={activeClients} icon={Users} href="/dashboard/clients" trend={4} />
        <StatCard label="Sessions today" value={todaysAppointments.length} icon={CalendarCheck} href="/dashboard/schedule" sublabel={todaysAppointments[0] ? `Next: ${todaysAppointments[0].title}` : undefined} />
        <StatCard label="Check-ins to review" value={pendingCheckIns.length} icon={ClipboardCheck} href="/dashboard/checkins" tone={pendingCheckIns.length > 0 ? "warning" : "default"} />
        <StatCard label="Missed workouts (30d)" value={missedWorkouts} icon={TrendingDown} tone={missedWorkouts > 5 ? "warning" : "default"} sublabel="Across all active clients" />
        <StatCard label="At-risk clients" value={atRiskClients.length} icon={ShieldAlert} href="/dashboard/clients?filter=at_risk" tone={atRiskClients.length > 0 ? "danger" : "default"} />
        <StatCard label="Monthly recurring revenue" value={formatCurrency(mrrCents)} icon={DollarSign} href="/dashboard/payments" trend={6} />
        <StatCard label="Failed payments" value={formatCurrency(failedCents)} icon={CreditCard} href="/dashboard/payments" tone={failedCents > 0 ? "danger" : "default"} />
        <StatCard label="Upcoming payments" value={formatCurrency(upcomingCents)} icon={CreditCard} href="/dashboard/payments" sublabel="Next 30 days" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <PriorityFeed items={priorityFeed} />
          <ClientEngagementTable clients={clients} />
        </div>
        <div className="space-y-6">
          <TodaysSchedule appointments={todaysAppointments} />
          <Card>
            <CardHeader><CardTitle>Recent personal records</CardTitle></CardHeader>
            <CardContent className="pt-2">
              {recentPRs.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No PRs logged yet this cycle.</p>}
              <ul className="space-y-3">
                {recentPRs.slice(0, 5).map(({ client, prCount, lastCompletedAt }) => (
                  <li key={client.id}>
                    <Link href={`/dashboard/clients/${client.id}`} className="flex items-center gap-3">
                      <Avatar className="size-9"><AvatarFallback className="bg-lime/20 text-lime-foreground dark:text-lime">{initials(client.name)}</AvatarFallback></Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{client.name}</p>
                        <p className="text-xs text-muted-foreground">{lastCompletedAt ? relativeTime(lastCompletedAt) : ""}</p>
                      </div>
                      <Badge variant="lime" className="gap-1"><Trophy className="size-3" /> {prCount} PR{prCount > 1 ? "s" : ""}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
