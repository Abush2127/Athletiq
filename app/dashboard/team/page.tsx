"use client";

import * as React from "react";
import { UserPlus, MapPin, Users, Building2, DollarSign, Shield, Plus } from "lucide-react";
import * as repo from "@/lib/data/repo";
import * as analytics from "@/lib/data/analytics";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatCard } from "@/components/dashboard/stat-card";
import { initials, formatCurrency } from "@/lib/utils";
import { toast } from "sonner";

export default function TeamPage() {
  const team = repo.getTeam();
  const trainers = repo.getTrainers();
  const [inviteOpen, setInviteOpen] = React.useState(false);
  const [financialsVisible, setFinancialsVisible] = React.useState<Record<string, boolean>>({ trainer_maya: true, trainer_devon: false });

  const totalActive = trainers.reduce((s, t) => s + analytics.computeActiveClientCount(t.profile.id), 0);
  const totalMRR = trainers.reduce((s, t) => s + analytics.computeMRRCents(t.profile.id), 0);
  const totalAtRisk = trainers.reduce((s, t) => s + analytics.computeAtRiskCount(t.profile.id), 0);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">{team.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">Team, locations, and business-wide performance.</p>
        </div>
        <Button onClick={() => setInviteOpen(true)}><UserPlus /> Invite trainer</Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Active clients (all trainers)" value={totalActive} icon={Users} />
        <StatCard label="Combined MRR" value={formatCurrency(totalMRR)} icon={DollarSign} />
        <StatCard label="At-risk clients" value={totalAtRisk} icon={Shield} tone={totalAtRisk > 0 ? "danger" : "default"} />
        <StatCard label="Seats used" value={`${trainers.length}/${team.seatLimit}`} icon={Building2} />
      </div>

      <Card>
        <CardHeader><CardTitle>Trainers</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {trainers.map((t) => {
            const activeClients = analytics.computeActiveClientCount(t.profile.id);
            const mrr = analytics.computeMRRCents(t.profile.id);
            return (
              <div key={t.profile.id} className="flex flex-col gap-3 rounded-xl border border-border p-3.5 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3">
                  <Avatar><AvatarFallback className="bg-lime/20 text-lime-foreground dark:text-lime">{initials(t.user.fullName)}</AvatarFallback></Avatar>
                  <div>
                    <p className="text-sm font-semibold">{t.user.fullName}</p>
                    <p className="text-xs text-muted-foreground">{t.profile.businessName}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 sm:ml-auto">
                  <Badge variant="outline">{activeClients} active clients</Badge>
                  <Badge variant="outline">{formatCurrency(mrr)} MRR</Badge>
                  <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Switch checked={financialsVisible[t.profile.id] ?? true} onCheckedChange={(v) => setFinancialsVisible((prev) => ({ ...prev, [t.profile.id]: v }))} />
                    Financials visible to trainer
                  </label>
                  <Button size="sm" variant="outline" onClick={() => toast.success(`Reassignment flow opened for ${t.user.fullName}'s clients`)}>Reassign clients</Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Locations</CardTitle>
            <Button size="sm" variant="outline" onClick={() => toast.success("Location added")}><Plus className="size-3.5" /> Add location</Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {team.locations.map((loc) => (
              <div key={loc.id} className="flex items-center gap-3 rounded-xl border border-border p-3">
                <MapPin className="size-4 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">{loc.name}</p>
                  <p className="text-xs text-muted-foreground">{loc.address}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Subscription seats</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div>
              <div className="flex items-center justify-between text-sm">
                <span>{trainers.length} of {team.seatLimit} seats used</span>
                <span className="tabular text-muted-foreground">{Math.round((trainers.length / team.seatLimit) * 100)}%</span>
              </div>
              <Progress value={(trainers.length / team.seatLimit) * 100} className="mt-1.5 h-2" />
            </div>
            <Button variant="outline" size="sm" className="w-full" onClick={() => toast.success("Redirecting to billing to add seats")}>Add more seats</Button>
          </CardContent>
        </Card>
      </div>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Invite a trainer</DialogTitle><DialogDescription>They&apos;ll receive an email to set up their profile and get assigned clients.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5"><Label>Email</Label><Input type="email" placeholder="trainer@studio.com" /></div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select defaultValue="trainer"><SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="trainer">Trainer</SelectItem><SelectItem value="assistant_coach">Assistant coach</SelectItem><SelectItem value="gym_admin">Gym admin</SelectItem></SelectContent>
              </Select>
            </div>
            <Button className="w-full" onClick={() => { setInviteOpen(false); toast.success("Invite sent"); }}>Send invite</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
