"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search, UserPlus, SlidersHorizontal } from "lucide-react";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import type { Client } from "@/lib/types/domain";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { initials, relativeTime } from "@/lib/utils";
import { engagementCategoryLabel } from "@/lib/data/engagement";
import { toast } from "sonner";

const STATUS_VARIANT: Record<Client["status"], "success" | "warning" | "destructive" | "secondary" | "info"> = {
  active: "success", trial: "info", paused: "secondary", at_risk: "destructive", churned: "secondary",
};

export default function ClientsDirectoryPage() {
  return (
    <React.Suspense fallback={null}>
      <ClientsDirectoryContent />
    </React.Suspense>
  );
}

function ClientsDirectoryContent() {
  const { role, trainerId } = useSession();
  const searchParams = useSearchParams();

  const allClients = role === "gym_admin" ? repo.getClients() : repo.getClients(trainerId);
  const trainers = repo.getTrainers();

  const [query, setQuery] = React.useState("");
  const [status, setStatus] = React.useState("all");
  const [modality, setModality] = React.useState("all");
  const [trainerFilter, setTrainerFilter] = React.useState("all");
  const [payment, setPayment] = React.useState("all");
  const [inviteOpen, setInviteOpen] = React.useState(searchParams.get("invite") === "1");

  const filtered = allClients.filter((c) => {
    if (query && !c.name.toLowerCase().includes(query.toLowerCase()) && !c.email.toLowerCase().includes(query.toLowerCase())) return false;
    if (status !== "all" && (status === "at_risk_engagement" ? c.engagementCategory !== "at_risk" : c.status !== status)) return false;
    if (modality !== "all" && c.modality !== modality) return false;
    if (trainerFilter !== "all" && c.trainerId !== trainerFilter) return false;
    if (payment !== "all" && c.paymentStatus !== payment) return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Clients</h1>
          <p className="mt-1 text-sm text-muted-foreground">{allClients.length} total · {filtered.length} shown</p>
        </div>
        <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
          <DialogTrigger asChild>
            <Button><UserPlus /> Invite client</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Invite a new client</DialogTitle>
              <DialogDescription>They&apos;ll receive an email invite to download the client app and complete their intake form.</DialogDescription>
            </DialogHeader>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                setInviteOpen(false);
                toast.success("Invite sent", { description: "We'll notify you once they accept." });
              }}
            >
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5"><Label>First name</Label><Input placeholder="Alex" required /></div>
                <div className="space-y-1.5"><Label>Last name</Label><Input placeholder="Rivera" required /></div>
              </div>
              <div className="space-y-1.5"><Label>Email</Label><Input type="email" placeholder="alex@email.com" required /></div>
              <div className="space-y-1.5">
                <Label>Starting program (optional)</Label>
                <Select defaultValue="none">
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Assign later</SelectItem>
                    {repo.getProgramTemplates(trainerId).map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <DialogFooter>
                <Button type="submit" className="w-full sm:w-auto">Send invite</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Search by name or email…" className="pl-9" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SlidersHorizontal className="hidden size-4 text-muted-foreground lg:block" />
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger size="sm" className="w-36"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="paused">Paused</SelectItem>
                <SelectItem value="trial">Trial</SelectItem>
                <SelectItem value="at_risk">At risk (status)</SelectItem>
                <SelectItem value="at_risk_engagement">At risk (engagement)</SelectItem>
              </SelectContent>
            </Select>
            <Select value={modality} onValueChange={setModality}>
              <SelectTrigger size="sm" className="w-32"><SelectValue placeholder="Modality" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All modalities</SelectItem>
                <SelectItem value="online">Online</SelectItem>
                <SelectItem value="in_person">In person</SelectItem>
                <SelectItem value="hybrid">Hybrid</SelectItem>
              </SelectContent>
            </Select>
            {role === "gym_admin" && (
              <Select value={trainerFilter} onValueChange={setTrainerFilter}>
                <SelectTrigger size="sm" className="w-40"><SelectValue placeholder="Trainer" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All trainers</SelectItem>
                  {trainers.map((t) => <SelectItem key={t.profile.id} value={t.profile.id}>{t.user.fullName}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            <Select value={payment} onValueChange={setPayment}>
              <SelectTrigger size="sm" className="w-36"><SelectValue placeholder="Payment" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All payments</SelectItem>
                <SelectItem value="current">Current</SelectItem>
                <SelectItem value="past_due">Past due</SelectItem>
                <SelectItem value="trialing">Trialing</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <Card><CardContent className="flex flex-col items-center gap-2 p-16 text-center">
          <Search className="size-8 text-muted-foreground" />
          <p className="font-medium">No clients match these filters</p>
          <p className="text-sm text-muted-foreground">Try clearing a filter or searching a different term.</p>
        </CardContent></Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c) => {
            const trainer = trainers.find((t) => t.profile.id === c.trainerId);
            return (
              <Link key={c.id} href={`/dashboard/clients/${c.id}`}>
                <Card className="h-full transition-colors hover:border-lime/60">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <Avatar className="size-11"><AvatarFallback className="bg-secondary">{initials(c.name)}</AvatarFallback></Avatar>
                        <div>
                          <p className="font-semibold leading-tight">{c.name}</p>
                          <p className="text-xs text-muted-foreground">{c.program}</p>
                        </div>
                      </div>
                      <Badge variant={STATUS_VARIANT[c.status]} className="capitalize">{c.status.replace("_", " ")}</Badge>
                    </div>

                    <div className="mt-4 flex items-center gap-2">
                      <Progress value={c.engagementScore} className="h-1.5 flex-1" indicatorClassName={c.engagementScore < 45 ? "bg-destructive" : c.engagementScore < 70 ? "bg-warning" : "bg-lime"} />
                      <span className="tabular text-xs font-medium text-muted-foreground">{c.engagementScore}</span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{engagementCategoryLabel(c.engagementCategory)}</p>

                    <div className="mt-4 flex flex-wrap items-center gap-1.5">
                      <Badge variant="outline" className="capitalize">{c.modality.replace("_", " ")}</Badge>
                      {c.paymentStatus === "past_due" && <Badge variant="destructive">Payment past due</Badge>}
                      {role === "gym_admin" && trainer && <Badge variant="outline">{trainer.user.fullName}</Badge>}
                    </div>

                    <p className="mt-3 text-xs text-muted-foreground">Last active {c.name && relativeTime(repo.getClientUser(c.id)?.lastActiveAt ?? c.joinedAt)}</p>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
