import * as repo from "@/lib/data/repo";
import { workoutCompletionPercent, checkInCompletionPercent } from "@/lib/data/engagement";

export function computeMRRCents(trainerId: string): number {
  const subs = repo.getSubscriptionsForTrainer(trainerId).filter((s) => s.status === "active" || s.status === "past_due");
  const packages = repo.getPackages(trainerId);
  return subs.reduce((sum, s) => {
    const pkg = packages.find((p) => p.id === s.packageId);
    return sum + (pkg?.billingInterval === "month" ? pkg.priceCents : 0);
  }, 0);
}

export function computeActiveClientCount(trainerId: string): number {
  return repo.getClients(trainerId).filter((c) => c.status === "active").length;
}

export function computeAtRiskCount(trainerId: string): number {
  return repo.getClients(trainerId).filter((c) => c.status === "at_risk" || c.engagementCategory === "at_risk").length;
}

export function computeNewClientsThisMonth(trainerId: string): number {
  const cutoff = Date.now() - 30 * 86400000;
  return repo.getClients(trainerId).filter((c) => new Date(c.joinedAt).getTime() >= cutoff).length;
}

export function computeChurnRate(trainerId: string): number {
  const all = repo.getClients(trainerId);
  const churned = all.filter((c) => c.status === "churned").length;
  const paused = all.filter((c) => c.status === "paused").length;
  const total = all.length || 1;
  return Math.round(((churned + paused * 0.5) / total) * 1000) / 10;
}

export function computeRetentionRate(trainerId: string): number {
  return Math.round((100 - computeChurnRate(trainerId)) * 10) / 10;
}

export function computeAvgAdherence(trainerId: string): number {
  const clients = repo.getClients(trainerId);
  if (clients.length === 0) return 0;
  const total = clients.reduce((sum, c) => sum + workoutCompletionPercent(c.id), 0);
  return Math.round(total / clients.length);
}

export function computeAvgCheckInCompletion(trainerId: string): number {
  const clients = repo.getClients(trainerId);
  if (clients.length === 0) return 0;
  const total = clients.reduce((sum, c) => sum + checkInCompletionPercent(c.id), 0);
  return Math.round(total / clients.length);
}

export function computeFailedPaymentsCents(trainerId: string): number {
  return repo.getPayments(trainerId).filter((p) => p.status === "failed").reduce((s, p) => s + p.amountCents, 0);
}

export function computeUpcomingPaymentsCents(trainerId: string): number {
  return repo.getPayments(trainerId).filter((p) => p.status === "pending").reduce((s, p) => s + p.amountCents, 0);
}

export function computeRevenueThisMonthCents(trainerId: string): number {
  const cutoff = Date.now() - 30 * 86400000;
  return repo
    .getPayments(trainerId)
    .filter((p) => p.status === "succeeded" && p.paidAt && new Date(p.paidAt).getTime() >= cutoff)
    .reduce((s, p) => s + p.amountCents, 0);
}

export function computeLeadConversionRate(trainerId: string): number {
  const leads = repo.getLeads(trainerId);
  if (leads.length === 0) return 0;
  const won = leads.filter((l) => l.stage === "won").length;
  const closed = leads.filter((l) => l.stage === "won" || l.stage === "lost").length;
  return closed === 0 ? 0 : Math.round((won / closed) * 100);
}

export function computePackagePerformance(trainerId: string) {
  const packages = repo.getPackages(trainerId);
  const subs = repo.getSubscriptionsForTrainer(trainerId);
  return packages.map((pkg) => {
    const activeCount = subs.filter((s) => s.packageId === pkg.id && (s.status === "active" || s.status === "trialing")).length;
    return { package: pkg, activeSubscribers: activeCount, mrrCents: pkg.billingInterval === "month" ? activeCount * pkg.priceCents : 0 };
  });
}

export function revenueTrend(trainerId: string, months = 6): { label: string; revenue: number }[] {
  const base = computeRevenueThisMonthCents(trainerId) / 100;
  const out: { label: string; revenue: number }[] = [];
  const now = new Date();
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const label = d.toLocaleDateString("en-US", { month: "short" });
    const growth = 1 - i * 0.07 + (i % 2 === 0 ? 0.02 : -0.01);
    out.push({ label, revenue: Math.max(400, Math.round(base * growth)) });
  }
  return out;
}

export function clientGrowthTrend(trainerId: string, months = 6): { label: string; clients: number }[] {
  const current = repo.getClients(trainerId).length;
  const out: { label: string; clients: number }[] = [];
  const now = new Date();
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const label = d.toLocaleDateString("en-US", { month: "short" });
    const value = Math.max(1, current - Math.round(i * 0.8));
    out.push({ label, clients: value });
  }
  return out;
}
