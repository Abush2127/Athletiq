"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Zap, ArrowRight, Plus, Filter, Play, Trash2 } from "lucide-react";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import type { Automation, AutomationActionType, AutomationTrigger } from "@/lib/types/domain";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { relativeTime } from "@/lib/utils";
import { toast } from "sonner";

const TRIGGER_LABEL: Record<AutomationTrigger, string> = {
  client_added: "Client added", program_assigned: "Program assigned", workout_missed: "Workout missed",
  workout_completed: "Workout completed", check_in_submitted: "Check-in submitted", check_in_overdue: "Check-in overdue",
  appointment_booked: "Appointment booked", payment_failed: "Payment failed", client_inactive: "Client inactive",
  goal_achieved: "Goal achieved",
};
const ACTION_LABEL: Record<AutomationActionType, string> = {
  send_message: "Send in-app message", send_email: "Send email", send_push: "Send push notification",
  assign_form: "Assign form", assign_program: "Assign program", create_task: "Create task",
  notify_trainer: "Notify trainer", change_client_status: "Change client status", add_tag: "Add tag",
};

export default function AutomationsPage() {
  return (
    <React.Suspense fallback={null}>
      <AutomationsContent />
    </React.Suspense>
  );
}

function AutomationsContent() {
  const searchParams = useSearchParams();
  const { trainerId } = useSession();
  const tid = trainerId ?? "trainer_jordan";
  const [automations, setAutomations] = React.useState<Automation[]>(() => repo.getAutomations(tid));
  const [createOpen, setCreateOpen] = React.useState(searchParams.get("create") === "1");
  const [trigger, setTrigger] = React.useState<AutomationTrigger>("workout_missed");
  const [action, setAction] = React.useState<AutomationActionType>("notify_trainer");
  const [name, setName] = React.useState("");

  function toggle(id: string) {
    setAutomations((prev) => prev.map((a) => (a.id === id ? { ...a, active: !a.active } : a)));
  }
  function remove(id: string) {
    setAutomations((prev) => prev.filter((a) => a.id !== id));
    toast.success("Automation deleted");
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Automations</h1>
          <p className="mt-1 text-sm text-muted-foreground">Trigger → condition → action workflows that run automatically.</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}><Plus /> New automation</Button>
      </div>

      <div className="space-y-3">
        {automations.map((a) => (
          <Card key={a.id} className={!a.active ? "opacity-60" : undefined}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-lime/20"><Zap className="size-4 text-lime-foreground dark:text-lime" /></span>
                  <p className="font-semibold">{a.name}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={a.active} onCheckedChange={() => toggle(a.id)} />
                  <Button variant="ghost" size="icon-sm" onClick={() => remove(a.id)}><Trash2 className="size-3.5 text-muted-foreground" /></Button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <Badge variant="info">{TRIGGER_LABEL[a.trigger]}</Badge>
                {a.conditions.length > 0 && (
                  <>
                    <ArrowRight className="size-3.5 text-muted-foreground" />
                    <Badge variant="outline" className="gap-1"><Filter className="size-3" /> {a.conditions.map((c) => `${c.field} ${c.operator} ${c.value}`).join(", ")}</Badge>
                  </>
                )}
                <ArrowRight className="size-3.5 text-muted-foreground" />
                {a.actions.map((act, i) => (
                  <Badge key={i} variant="lime">{ACTION_LABEL[act.type]}</Badge>
                ))}
              </div>

              <p className="mt-3 text-xs text-muted-foreground">
                {a.lastRunAt ? `Last ran ${relativeTime(a.lastRunAt)}` : "Never run"} · {a.runCount} total runs
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Build an automation</DialogTitle>
            <DialogDescription>Connect a trigger to an action — Forma handles the rest.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5"><Label>Automation name</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Re-engage inactive clients" /></div>

            <div className="rounded-2xl border border-border p-4">
              <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">1. When this happens</p>
              <Select value={trigger} onValueChange={(v) => setTrigger(v as AutomationTrigger)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{(Object.keys(TRIGGER_LABEL) as AutomationTrigger[]).map((t) => <SelectItem key={t} value={t}>{TRIGGER_LABEL[t]}</SelectItem>)}</SelectContent>
              </Select>
            </div>

            <div className="flex justify-center"><ArrowRight className="size-4 rotate-90 text-muted-foreground" /></div>

            <div className="rounded-2xl border border-border p-4">
              <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">2. Do this</p>
              <Select value={action} onValueChange={(v) => setAction(v as AutomationActionType)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{(Object.keys(ACTION_LABEL) as AutomationActionType[]).map((t) => <SelectItem key={t} value={t}>{ACTION_LABEL[t]}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              className="w-full sm:w-auto"
              onClick={() => {
                setAutomations((prev) => [
                  { id: `auto_${Date.now()}`, trainerId: tid, name: name || "New automation", active: true, trigger, conditions: [], actions: [{ type: action, params: {} }], runCount: 0 },
                  ...prev,
                ]);
                setCreateOpen(false);
                toast.success("Automation created");
              }}
            >
              <Play className="size-3.5" /> Activate automation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
