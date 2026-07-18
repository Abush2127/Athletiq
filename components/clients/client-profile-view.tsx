"use client";

import * as React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Mail, Phone, MessageSquare, CalendarPlus, Pencil, Target, Dumbbell, AlertTriangle,
  Pin, FileText, Download, Camera, ClipboardCheck, Flame, TrendingUp, CreditCard,
} from "lucide-react";
import * as repo from "@/lib/data/repo";
import { engagementFactors, engagementExplanation, engagementCategoryLabel, habitAdherencePercent } from "@/lib/data/engagement";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TrendLineChart } from "@/components/charts/trend-line-chart";
import { initials, formatDate, formatCurrency, relativeTime } from "@/lib/utils";

const STATUS_VARIANT: Record<string, "success" | "warning" | "destructive" | "secondary" | "info"> = {
  active: "success", trial: "info", paused: "secondary", at_risk: "destructive", churned: "secondary",
};

export function ClientProfileView({ clientId }: { clientId: string }) {
  const client = repo.getClient(clientId);
  const clientUser = repo.getClientUser(clientId);
  if (!client || !clientUser) return notFound();

  const trainer = repo.getTrainer(client.trainerId);
  const program = repo.getProgramForClient(clientId);
  const logs = repo.getWorkoutLogsForClient(clientId);
  const checkIns = repo.getCheckInsForClient(clientId);
  const habits = repo.getHabitsForClient(clientId);
  const appointments = repo.getAppointmentsForClient(clientId);
  const payments = repo.getPaymentsForClient(clientId);
  const subscription = repo.getSubscriptionForClient(clientId);
  const notes = repo.getNotesForClient(clientId);
  const files = repo.getFilesForClient(clientId);
  const weightEntries = repo.getProgressEntriesForClient(clientId, "body_weight");
  const factors = engagementFactors(client);

  const completedLogs = logs.filter((l) => l.status === "completed").length;
  const totalLogs = logs.length;
  const prTotal = logs.reduce((sum, l) => sum + l.setLogs.filter((s) => s.isPersonalRecord).length, 0);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Card>
        <CardContent className="flex flex-col gap-6 p-6 sm:flex-row sm:items-start">
          <Avatar className="size-20 shrink-0">
            <AvatarFallback className="bg-lime/20 text-xl text-lime-foreground dark:text-lime">{initials(client.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold">{client.name}</h1>
              <Badge variant={STATUS_VARIANT[client.status]} className="capitalize">{client.status.replace("_", " ")}</Badge>
              <Badge variant="outline" className="capitalize">{client.modality.replace("_", " ")}</Badge>
              {client.paymentStatus === "past_due" && <Badge variant="destructive">Payment past due</Badge>}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5"><Mail className="size-3.5" /> {client.email}</span>
              {clientUser.phone && <span className="flex items-center gap-1.5"><Phone className="size-3.5" /> {clientUser.phone}</span>}
              <span>Client since {formatDate(client.joinedAt, { month: "long", year: "numeric" })}</span>
              {trainer && <span>Coach: {trainer.user.fullName}</span>}
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {client.goals.map((g) => (
                <Badge key={g} variant="secondary" className="gap-1"><Target className="size-3" /> {g}</Badge>
              ))}
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-center gap-2 rounded-2xl bg-secondary p-4">
            <p className="text-xs font-medium text-muted-foreground">Engagement score</p>
            <p className="font-display text-4xl font-bold tabular">{client.engagementScore}</p>
            <Badge variant={client.engagementCategory === "at_risk" ? "destructive" : client.engagementCategory === "needs_attention" ? "warning" : "success"}>
              {engagementCategoryLabel(client.engagementCategory)}
            </Badge>
          </div>
        </CardContent>
        <CardContent className="flex flex-wrap gap-2 border-t border-border p-4 pt-4">
          <Button size="sm" asChild><Link href={`/dashboard/messages?client=${clientId}`}><MessageSquare /> Message</Link></Button>
          <Button size="sm" variant="outline" asChild><Link href={`/dashboard/schedule?client=${clientId}`}><CalendarPlus /> Schedule session</Link></Button>
          <Button size="sm" variant="outline"><Pencil /> Edit profile</Button>
        </CardContent>
      </Card>

      <Tabs defaultValue="overview">
        <TabsList className="w-full justify-start overflow-x-auto sm:w-fit">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="programs">Programs & Workouts</TabsTrigger>
          <TabsTrigger value="progress">Progress</TabsTrigger>
          <TabsTrigger value="checkins">Check-Ins & Habits</TabsTrigger>
          <TabsTrigger value="schedule">Schedule</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
          <TabsTrigger value="notes">Notes & Files</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader><CardTitle>Client details</CardTitle></CardHeader>
              <CardContent className="grid gap-4 pt-2 sm:grid-cols-2">
                <Detail label="Experience level" value={<span className="capitalize">{client.experienceLevel}</span>} />
                <Detail label="Equipment access" value={client.equipmentAccess.join(", ") || "Not specified"} />
                <Detail label="Coaching modality" value={<span className="capitalize">{client.modality.replace("_", " ")}</span>} />
                <Detail label="Tags" value={client.tags.length ? client.tags.map((t) => <Badge key={t} variant="outline" className="mr-1">{t}</Badge>) : "None"} />
                <div className="sm:col-span-2">
                  <Detail
                    label="Injuries / limitations"
                    value={
                      client.injuriesLimitations ? (
                        <span className="flex items-start gap-1.5 text-warning"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" />{client.injuriesLimitations}</span>
                      ) : (
                        "None reported"
                      )
                    }
                  />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Why this score?</CardTitle></CardHeader>
              <CardContent className="space-y-3 pt-2">
                <p className="text-sm text-muted-foreground">{engagementExplanation(client)}</p>
                <div className="space-y-2.5">
                  {factors.map((f) => (
                    <div key={f.label}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">{f.label}</span>
                        <span className="tabular font-medium">{f.score}%</span>
                      </div>
                      <Progress value={f.score} className="mt-1 h-1.5" indicatorClassName={f.score < 45 ? "bg-destructive" : f.score < 70 ? "bg-warning" : "bg-lime"} />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="programs" className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle>{program?.name ?? "No program assigned"}</CardTitle>
              {program && <Button size="sm" variant="outline" asChild><Link href={`/dashboard/programs/builder?program=${program.id}`}><Dumbbell /> Open in builder</Link></Button>}
            </CardHeader>
            <CardContent className="pt-2">
              {program ? (
                <>
                  <p className="text-sm text-muted-foreground">{program.description}</p>
                  <div className="mt-3 flex gap-6 text-sm">
                    <span><span className="tabular font-semibold">{program.durationWeeks}</span> weeks</span>
                    <span><span className="tabular font-semibold">{completedLogs}/{totalLogs}</span> workouts completed</span>
                    <span><span className="tabular font-semibold text-lime-foreground dark:text-lime">{prTotal}</span> personal records</span>
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Assign a program from the workout builder.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Workout history</CardTitle></CardHeader>
            <CardContent className="pt-2">
              <Table>
                <TableHeader><TableRow><TableHead>Workout</TableHead><TableHead>Status</TableHead><TableHead>RPE</TableHead><TableHead>PRs</TableHead></TableRow></TableHeader>
                <TableBody>
                  {logs.slice(0, 12).map((log) => {
                    const workout = program?.workouts.find((w) => w.id === log.workoutId);
                    const prs = log.setLogs.filter((s) => s.isPersonalRecord).length;
                    return (
                      <TableRow key={log.id}>
                        <TableCell className="font-medium">{workout?.name ?? "Workout"}</TableCell>
                        <TableCell>
                          <Badge variant={log.status === "completed" ? "success" : log.status === "skipped" ? "destructive" : "secondary"} className="capitalize">
                            {log.status.replace("_", " ")}
                          </Badge>
                        </TableCell>
                        <TableCell className="tabular">{log.perceivedExertion ?? "—"}</TableCell>
                        <TableCell>{prs > 0 ? <Badge variant="lime">{prs} PR</Badge> : "—"}</TableCell>
                      </TableRow>
                    );
                  })}
                  {logs.length === 0 && <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">No workout history yet.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="progress" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Body weight trend</CardTitle></CardHeader>
              <CardContent className="pt-2">
                {weightEntries.length > 1 ? (
                  <TrendLineChart data={weightEntries.map((e) => ({ label: formatDate(e.entryDate), value: e.value }))} unit=" lb" />
                ) : (
                  <p className="py-10 text-center text-sm text-muted-foreground">Not enough data yet.</p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Adherence</CardTitle></CardHeader>
              <CardContent className="space-y-4 pt-2">
                <RingStat label="Planned vs. completed workouts" value={totalLogs === 0 ? 0 : Math.round((completedLogs / totalLogs) * 100)} sublabel={`${completedLogs} of ${totalLogs} completed`} />
                <RingStat label="Check-in completion" value={checkIns.length === 0 ? 0 : Math.round((checkIns.filter((c) => c.submittedAt).length / checkIns.length) * 100)} sublabel={`${checkIns.filter((c) => c.submittedAt).length} of ${checkIns.length} submitted`} />
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader><CardTitle>Progress photos</CardTitle></CardHeader>
            <CardContent className="pt-2">
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="flex aspect-[3/4] items-center justify-center rounded-xl bg-secondary text-muted-foreground">
                    <Camera className="size-5" />
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">Photos are stored privately and only visible to {client.name.split(" ")[0]} and their coach.</p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="checkins" className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Check-ins</CardTitle></CardHeader>
            <CardContent className="space-y-3 pt-2">
              {checkIns.slice().reverse().map((ci) => (
                <div key={ci.id} className="flex items-center justify-between rounded-xl border border-border p-3">
                  <div className="flex items-center gap-3">
                    <span className="flex size-8 items-center justify-center rounded-full bg-secondary"><ClipboardCheck className="size-4" /></span>
                    <div>
                      <p className="text-sm font-medium">{ci.formName} — due {formatDate(ci.dueDate)}</p>
                      <p className="text-xs text-muted-foreground">{ci.submittedAt ? `Submitted ${relativeTime(ci.submittedAt)}` : "Not submitted"}</p>
                    </div>
                  </div>
                  {ci.submittedAt ? (
                    <Badge variant={ci.reviewedAt ? "secondary" : "warning"}>{ci.reviewedAt ? "Reviewed" : "Needs review"}</Badge>
                  ) : (
                    <Badge variant="destructive">Overdue</Badge>
                  )}
                </div>
              ))}
              {checkIns.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No check-ins yet.</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Habits</CardTitle></CardHeader>
            <CardContent className="space-y-4 pt-2">
              {habits.map((h) => {
                const pct = habitAdherencePercent(client.id) ;
                const recent = h.logs.slice(-14);
                const streak = [...recent].reverse().findIndex((l) => !l.completed);
                const currentStreak = streak === -1 ? recent.length : streak;
                return (
                  <div key={h.id}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">{h.name}</span>
                      <span className="flex items-center gap-1 text-xs text-muted-foreground"><Flame className="size-3.5 text-warning" /> {currentStreak}-day streak</span>
                    </div>
                    <div className="mt-1.5 flex gap-1">
                      {recent.map((l, i) => (
                        <span key={i} className={`h-2 flex-1 rounded-full ${l.completed ? "bg-lime" : "bg-secondary"}`} />
                      ))}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{pct}% adherence (14 days)</p>
                  </div>
                );
              })}
              {habits.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No habits assigned.</p>}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="schedule">
          <Card>
            <CardHeader><CardTitle>Appointments</CardTitle></CardHeader>
            <CardContent className="pt-2">
              <Table>
                <TableHeader><TableRow><TableHead>Session</TableHead><TableHead>Date</TableHead><TableHead>Type</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
                <TableBody>
                  {appointments.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="font-medium">{a.title}</TableCell>
                      <TableCell>{formatDate(a.startsAt, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</TableCell>
                      <TableCell className="capitalize">{a.locationType.replace("_", " ")}</TableCell>
                      <TableCell><Badge variant={a.status === "confirmed" ? "success" : a.status === "no_show" || a.status === "cancelled" ? "destructive" : "secondary"} className="capitalize">{a.status.replace("_", " ")}</Badge></TableCell>
                    </TableRow>
                  ))}
                  {appointments.length === 0 && <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">No sessions scheduled.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payments" className="space-y-6">
          {subscription && (
            <Card>
              <CardContent className="flex items-center justify-between p-5">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-secondary"><CreditCard className="size-5" /></span>
                  <div>
                    <p className="text-sm font-semibold">{subscription.packageName}</p>
                    <p className="text-xs text-muted-foreground">Renews {formatDate(subscription.currentPeriodEnd, { month: "long", day: "numeric" })}</p>
                  </div>
                </div>
                <Badge variant={subscription.status === "active" ? "success" : subscription.status === "past_due" ? "destructive" : "secondary"} className="capitalize">{subscription.status.replace("_", " ")}</Badge>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader><CardTitle>Payment history</CardTitle></CardHeader>
            <CardContent className="pt-2">
              <Table>
                <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Amount</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
                <TableBody>
                  {payments.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>{formatDate(p.createdAt, { month: "short", day: "numeric", year: "numeric" })}</TableCell>
                      <TableCell className="tabular">{formatCurrency(p.amountCents)}</TableCell>
                      <TableCell><Badge variant={p.status === "succeeded" ? "success" : p.status === "failed" ? "destructive" : p.status === "refunded" ? "secondary" : "warning"} className="capitalize">{p.status}</Badge></TableCell>
                      <TableCell>{p.invoiceUrl && <Button variant="ghost" size="sm">View invoice</Button>}</TableCell>
                    </TableRow>
                  ))}
                  {payments.length === 0 && <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">No payments yet.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notes" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Notes</CardTitle></CardHeader>
              <CardContent className="space-y-3 pt-2">
                {notes.map((n) => (
                  <div key={n.id} className="rounded-xl border border-border p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium text-muted-foreground">{n.authorName} · {relativeTime(n.createdAt)}</p>
                      {n.pinned && <Pin className="size-3.5 text-warning" />}
                    </div>
                    <p className="mt-1 text-sm">{n.body}</p>
                  </div>
                ))}
                {notes.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No notes yet.</p>}
                <Button variant="outline" size="sm" className="w-full">+ Add note</Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Files</CardTitle></CardHeader>
              <CardContent className="space-y-2 pt-2">
                {files.map((f) => (
                  <div key={f.id} className="flex items-center justify-between rounded-xl border border-border p-3">
                    <div className="flex items-center gap-2.5">
                      <FileText className="size-4 text-muted-foreground" />
                      <div>
                        <p className="text-sm font-medium">{f.fileName}</p>
                        <p className="text-xs text-muted-foreground">{(f.sizeBytes / 1000).toFixed(0)} KB · {relativeTime(f.createdAt)}</p>
                      </div>
                    </div>
                    <Button variant="ghost" size="icon-sm"><Download className="size-3.5" /></Button>
                  </div>
                ))}
                {files.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No files uploaded.</p>}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="mt-1 text-sm">{value}</div>
    </div>
  );
}

function RingStat({ label, value, sublabel }: { label: string; value: number; sublabel: string }) {
  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="flex items-center gap-1 tabular font-semibold"><TrendingUp className="size-3.5 text-lime-foreground dark:text-lime" />{value}%</span>
      </div>
      <Progress value={value} className="mt-1.5 h-2" />
      <p className="mt-1 text-xs text-muted-foreground">{sublabel}</p>
    </div>
  );
}
