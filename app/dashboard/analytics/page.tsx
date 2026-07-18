"use client";

import { Users, UserPlus, TrendingDown, TrendingUp, DollarSign, ClipboardCheck, Clock, Target, ShieldAlert, Dumbbell } from "lucide-react";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import * as analytics from "@/lib/data/analytics";
import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendLineChart } from "@/components/charts/trend-line-chart";
import { SimpleBarChart } from "@/components/charts/simple-bar-chart";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";

export default function AnalyticsPage() {
  const { trainerId } = useSession();
  const tid = trainerId ?? "trainer_jordan";
  const trainer = repo.getTrainer(tid);

  const active = analytics.computeActiveClientCount(tid);
  const newClients = analytics.computeNewClientsThisMonth(tid);
  const churn = analytics.computeChurnRate(tid);
  const retention = analytics.computeRetentionRate(tid);
  const mrr = analytics.computeMRRCents(tid);
  const revenue = analytics.computeRevenueThisMonthCents(tid);
  const adherence = analytics.computeAvgAdherence(tid);
  const checkInPct = analytics.computeAvgCheckInCompletion(tid);
  const leadConversion = analytics.computeLeadConversionRate(tid);
  const atRisk = analytics.computeAtRiskCount(tid);
  const packagePerf = analytics.computePackagePerformance(tid);
  const revenueTrend = analytics.revenueTrend(tid);
  const growthTrend = analytics.clientGrowthTrend(tid);
  const leads = repo.getLeads(tid);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Analytics</h1>
        <p className="mt-1 text-sm text-muted-foreground">Business performance for {trainer?.profile.businessName}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Active clients" value={active} icon={Users} />
        <StatCard label="New this month" value={newClients} icon={UserPlus} />
        <StatCard label="Churn rate" value={`${churn}%`} icon={TrendingDown} tone={churn > 10 ? "danger" : "default"} />
        <StatCard label="Retention" value={`${retention}%`} icon={TrendingUp} tone="success" />
        <StatCard label="At-risk clients" value={atRisk} icon={ShieldAlert} tone={atRisk > 0 ? "danger" : "default"} />
        <StatCard label="Response time" value={`${trainer?.profile.responseTimeMinutesAvg ?? "—"}m`} icon={Clock} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Revenue trend</CardTitle>
            <span className="font-display text-xl font-bold tabular">{formatCurrency(mrr)} <span className="text-xs font-normal text-muted-foreground">MRR</span></span>
          </CardHeader>
          <CardContent>
            <TrendLineChart data={revenueTrend.map((r) => ({ label: r.label, value: r.revenue }))} unit="$" color="#3976F6" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Client growth</CardTitle></CardHeader>
          <CardContent>
            <SimpleBarChart data={growthTrend.map((g) => ({ label: g.label, value: g.clients }))} color="#B7F34A" />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Dumbbell className="size-4" /> Workout adherence</CardTitle></CardHeader>
          <CardContent>
            <p className="font-display text-4xl font-bold tabular">{adherence}%</p>
            <p className="mt-1 text-xs text-muted-foreground">Average across active clients</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><ClipboardCheck className="size-4" /> Check-in completion</CardTitle></CardHeader>
          <CardContent>
            <p className="font-display text-4xl font-bold tabular">{checkInPct}%</p>
            <p className="mt-1 text-xs text-muted-foreground">Average across active clients</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Target className="size-4" /> Lead conversion</CardTitle></CardHeader>
          <CardContent>
            <p className="font-display text-4xl font-bold tabular">{leadConversion}%</p>
            <p className="mt-1 text-xs text-muted-foreground">{leads.filter((l) => l.stage === "won").length} won of {leads.filter((l) => l.stage === "won" || l.stage === "lost").length} closed</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Package performance</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {packagePerf.map(({ package: pkg, activeSubscribers, mrrCents }) => (
            <div key={pkg.id} className="flex items-center justify-between rounded-xl border border-border p-3">
              <div>
                <p className="text-sm font-medium">{pkg.name}</p>
                <p className="text-xs text-muted-foreground capitalize">{pkg.kind.replace("_", " ")}</p>
              </div>
              <div className="flex items-center gap-4">
                <Badge variant="outline">{activeSubscribers} active</Badge>
                {mrrCents > 0 && <span className="tabular text-sm font-semibold">{formatCurrency(mrrCents)}/mo</span>}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>This month&apos;s revenue</CardTitle></CardHeader>
        <CardContent>
          <p className="font-display text-3xl font-bold tabular">{formatCurrency(revenue)}</p>
          <p className="mt-1 flex items-center gap-1 text-xs text-success"><DollarSign className="size-3.5" /> Trending up from last month</p>
        </CardContent>
      </Card>
    </div>
  );
}
