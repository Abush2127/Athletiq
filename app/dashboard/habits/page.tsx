"use client";

import * as React from "react";
import { Plus, Flame } from "lucide-react";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import { habitAdherencePercent } from "@/lib/data/engagement";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { initials } from "@/lib/utils";
import { toast } from "sonner";

const HABIT_PRESETS = ["Daily Steps", "Water Intake", "Sleep 7+ Hours", "Protein Target", "Vegetables", "Meditation", "Mobility Work", "Morning Routine", "Meal Prep"];

export default function HabitsPage() {
  const { trainerId } = useSession();
  const tid = trainerId ?? "trainer_jordan";
  const clients = repo.getClients(tid);
  const [assignOpen, setAssignOpen] = React.useState(false);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Habits</h1>
          <p className="mt-1 text-sm text-muted-foreground">Daily habit adherence across your roster.</p>
        </div>
        <Button onClick={() => setAssignOpen(true)}><Plus /> Assign habit</Button>
      </div>

      <div className="space-y-3">
        {clients.map((client) => {
          const habits = repo.getHabitsForClient(client.id);
          const pct = habitAdherencePercent(client.id);
          return (
            <Card key={client.id}>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <Avatar><AvatarFallback>{initials(client.name)}</AvatarFallback></Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{client.name}</p>
                    <p className="text-xs text-muted-foreground">{habits.length} habits assigned</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Progress value={pct} className="h-1.5 w-24" indicatorClassName={pct < 45 ? "bg-destructive" : pct < 70 ? "bg-warning" : "bg-lime"} />
                    <span className="tabular text-xs font-medium">{pct}%</span>
                  </div>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {habits.map((h) => {
                    const recent = h.logs.slice(-14);
                    const streak = [...recent].reverse().findIndex((l) => !l.completed);
                    const currentStreak = streak === -1 ? recent.length : streak;
                    return (
                      <div key={h.id} className="flex items-center justify-between rounded-lg bg-secondary px-3 py-2 text-xs">
                        <span className="font-medium">{h.name}</span>
                        <span className="flex items-center gap-1 text-muted-foreground"><Flame className="size-3 text-warning" /> {currentStreak}d</span>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign a habit</DialogTitle>
            <DialogDescription>Choose a client and a habit to start tracking daily.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Select><SelectTrigger className="w-full"><SelectValue placeholder="Select client" /></SelectTrigger>
              <SelectContent>{clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
            </Select>
            <Select defaultValue={HABIT_PRESETS[0]}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{HABIT_PRESETS.map((h) => <SelectItem key={h} value={h}>{h}</SelectItem>)}</SelectContent>
            </Select>
            <Input placeholder="Target (e.g. 8000 steps, 100oz)" />
            <Button className="w-full" onClick={() => { setAssignOpen(false); toast.success("Habit assigned"); }}>Assign habit</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
