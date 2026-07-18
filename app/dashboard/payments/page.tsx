"use client";

import * as React from "react";
import { CreditCard, DollarSign, TrendingUp, AlertCircle, Plus, Tag } from "lucide-react";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import * as analytics from "@/lib/data/analytics";
import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency, formatDate } from "@/lib/utils";
import { toast } from "sonner";

export default function PaymentsPage() {
  const { trainerId } = useSession();
  const tid = trainerId ?? "trainer_jordan";
  const trainer = repo.getTrainer(tid);
  const payments = repo.getPayments(tid);
  const packages = repo.getPackages(tid);
  const subscriptions = repo.getSubscriptionsForTrainer(tid);
  const discounts = repo.getDiscountCodes(tid);
  const [newPkgOpen, setNewPkgOpen] = React.useState(false);

  const mrr = analytics.computeMRRCents(tid);
  const failed = analytics.computeFailedPaymentsCents(tid);
  const upcoming = analytics.computeUpcomingPaymentsCents(tid);
  const activeSubs = subscriptions.filter((s) => s.status === "active").length;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Payments</h1>
          <p className="mt-1 text-sm text-muted-foreground">Powered by Stripe Connect</p>
        </div>
        <Card className="w-full sm:w-auto">
          <CardContent className="flex items-center gap-3 px-4 py-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-[#635bff]/10"><CreditCard className="size-4 text-[#635bff]" /></span>
            <div>
              <p className="text-xs font-medium">{trainer?.profile.stripeChargesEnabled ? "Stripe connected" : "Stripe not connected"}</p>
              <p className="text-[11px] text-muted-foreground">{trainer?.profile.stripeChargesEnabled ? "Charges enabled" : "Connect to accept payments"}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Monthly recurring revenue" value={formatCurrency(mrr)} icon={DollarSign} trend={6} />
        <StatCard label="Active subscriptions" value={activeSubs} icon={TrendingUp} />
        <StatCard label="Upcoming (30d)" value={formatCurrency(upcoming)} icon={CreditCard} />
        <StatCard label="Failed payments" value={formatCurrency(failed)} icon={AlertCircle} tone={failed > 0 ? "danger" : "default"} />
      </div>

      <Tabs defaultValue="history">
        <TabsList>
          <TabsTrigger value="history">Payment history</TabsTrigger>
          <TabsTrigger value="packages">Packages</TabsTrigger>
          <TabsTrigger value="discounts">Discount codes</TabsTrigger>
        </TabsList>

        <TabsContent value="history">
          <Card>
            <CardContent className="pt-4">
              <Table>
                <TableHeader><TableRow><TableHead>Client</TableHead><TableHead>Date</TableHead><TableHead>Amount</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
                <TableBody>
                  {payments.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.clientName}</TableCell>
                      <TableCell>{formatDate(p.createdAt, { month: "short", day: "numeric", year: "numeric" })}</TableCell>
                      <TableCell className="tabular">{formatCurrency(p.amountCents)}</TableCell>
                      <TableCell>
                        <Badge variant={p.status === "succeeded" ? "success" : p.status === "failed" ? "destructive" : p.status === "refunded" ? "secondary" : "warning"} className="capitalize">{p.status}</Badge>
                        {p.failureReason && <p className="mt-0.5 text-xs text-muted-foreground">{p.failureReason}</p>}
                      </TableCell>
                      <TableCell>{p.invoiceUrl && <Button variant="ghost" size="sm">Invoice</Button>}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="packages" className="space-y-4">
          <div className="flex justify-end"><Button onClick={() => setNewPkgOpen(true)}><Plus /> New package</Button></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {packages.map((pkg) => {
              const subCount = subscriptions.filter((s) => s.packageId === pkg.id && s.status !== "canceled").length;
              return (
                <Card key={pkg.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className="capitalize">{pkg.kind.replace("_", " ")}</Badge>
                      {!pkg.active && <Badge variant="secondary">Inactive</Badge>}
                    </div>
                    <p className="mt-2 font-semibold">{pkg.name}</p>
                    <p className="mt-1 font-display text-2xl font-bold tabular">
                      {formatCurrency(pkg.priceCents)}{pkg.billingInterval && <span className="text-sm font-normal text-muted-foreground">/{pkg.billingInterval}</span>}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5 text-xs text-muted-foreground">
                      {pkg.trialDays > 0 && <span>{pkg.trialDays}-day trial</span>}
                      {pkg.sessionCount && <span>{pkg.sessionCount} sessions</span>}
                      {pkg.setupFeeCents > 0 && <span>+{formatCurrency(pkg.setupFeeCents)} setup</span>}
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">{subCount} active subscriber{subCount === 1 ? "" : "s"}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="discounts" className="space-y-3">
          {discounts.map((d) => (
            <Card key={d.id}>
              <CardContent className="flex items-center gap-3 p-4">
                <span className="flex size-9 items-center justify-center rounded-xl bg-secondary"><Tag className="size-4" /></span>
                <div className="flex-1">
                  <p className="font-mono text-sm font-semibold">{d.code}</p>
                  <p className="text-xs text-muted-foreground">{d.percentOff ? `${d.percentOff}% off` : `${formatCurrency(d.amountOffCents ?? 0)} off`} · {d.redeemedCount} redemptions</p>
                </div>
                {d.expiresAt && <Badge variant="outline">Expires {formatDate(d.expiresAt, { month: "short", day: "numeric" })}</Badge>}
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>

      <Dialog open={newPkgOpen} onOpenChange={setNewPkgOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Create a package</DialogTitle><DialogDescription>Clients can purchase this directly through their booking page.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5"><Label>Package name</Label><Input placeholder="e.g. Online Coaching — Monthly" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select defaultValue="subscription"><SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="subscription">Monthly subscription</SelectItem>
                    <SelectItem value="one_time">One-time package</SelectItem>
                    <SelectItem value="session_pack">Session pack</SelectItem>
                    <SelectItem value="digital_product">Digital product</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label>Price</Label><Input type="number" placeholder="249" /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Free trial (days)</Label><Input type="number" placeholder="0" /></div>
              <div className="space-y-1.5"><Label>Setup fee</Label><Input type="number" placeholder="0" /></div>
            </div>
            <Button className="w-full" onClick={() => { setNewPkgOpen(false); toast.success("Package created"); }}>Create package</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
