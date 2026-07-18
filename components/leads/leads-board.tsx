"use client";

import * as React from "react";
import { DndContext, DragOverlay, PointerSensor, useSensor, useSensors, closestCorners, type DragEndEvent } from "@dnd-kit/core";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { Plus, Phone, Mail, Calendar, DollarSign } from "lucide-react";
import type { Lead, LeadStage } from "@/lib/types/domain";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn, formatCurrency, formatDate } from "@/lib/utils";
import { toast } from "sonner";

const STAGES: { id: LeadStage; label: string }[] = [
  { id: "new_lead", label: "New lead" },
  { id: "contacted", label: "Contacted" },
  { id: "consultation_booked", label: "Consultation booked" },
  { id: "proposal_sent", label: "Proposal sent" },
  { id: "won", label: "Won" },
  { id: "lost", label: "Lost" },
];

export function LeadsBoard({ trainerId, initialLeads }: { trainerId: string; initialLeads: Lead[] }) {
  const [leads, setLeads] = React.useState(initialLeads);
  const [activeDrag, setActiveDrag] = React.useState<Lead | null>(null);
  const [detail, setDetail] = React.useState<Lead | null>(null);
  const [createOpen, setCreateOpen] = React.useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  function handleDragEnd(e: DragEndEvent) {
    setActiveDrag(null);
    const { active, over } = e;
    if (!over) return;
    const leadId = String(active.id).replace("lead::", "");
    const overId = String(over.id);
    const targetStage = overId.startsWith("col::") ? (overId.replace("col::", "") as LeadStage) : leads.find((l) => `lead::${l.id}` === overId)?.stage;
    if (!targetStage) return;
    setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, stage: targetStage } : l)));
  }

  const totalPipelineValue = leads.filter((l) => l.stage !== "won" && l.stage !== "lost").reduce((s, l) => s + (l.expectedValueCents ?? 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Open pipeline value: <span className="font-semibold text-foreground tabular">{formatCurrency(totalPipelineValue)}</span></p>
        <Button onClick={() => setCreateOpen(true)}><Plus /> New lead</Button>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={(e) => setActiveDrag(leads.find((l) => `lead::${l.id}` === e.active.id) ?? null)}
        onDragEnd={handleDragEnd}
      >
        <div className="grid grid-cols-1 gap-3 overflow-x-auto pb-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 xl:gap-3">
          {STAGES.map((stage) => (
            <Column key={stage.id} stage={stage} leads={leads.filter((l) => l.stage === stage.id)} onOpen={setDetail} />
          ))}
        </div>
        <DragOverlay>{activeDrag && <LeadCardContent lead={activeDrag} />}</DragOverlay>
      </DndContext>

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent>
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle>{detail.fullName}</DialogTitle>
                <DialogDescription className="capitalize">{detail.source} · {STAGES.find((s) => s.id === detail.stage)?.label}</DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-sm">
                {detail.email && <p className="flex items-center gap-2"><Mail className="size-3.5 text-muted-foreground" /> {detail.email}</p>}
                {detail.phone && <p className="flex items-center gap-2"><Phone className="size-3.5 text-muted-foreground" /> {detail.phone}</p>}
                {detail.goals && <p><span className="font-medium">Goals: </span>{detail.goals}</p>}
                {detail.notes && <p><span className="font-medium">Notes: </span>{detail.notes}</p>}
                {detail.followUpTask && <p className="flex items-center gap-2"><Calendar className="size-3.5 text-muted-foreground" /> {detail.followUpTask}{detail.followUpDate ? ` — ${formatDate(detail.followUpDate)}` : ""}</p>}
                {detail.expectedValueCents && <p className="flex items-center gap-2"><DollarSign className="size-3.5 text-muted-foreground" /> Expected value: {formatCurrency(detail.expectedValueCents)}</p>}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDetail(null)}>Close</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add a lead</DialogTitle><DialogDescription>Track a new prospective client through your pipeline.</DialogDescription></DialogHeader>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const newLead: Lead = {
                id: `lead_${Date.now()}`,
                trainerId,
                fullName: String(form.get("name")),
                email: String(form.get("email")) || undefined,
                source: String(form.get("source")),
                stage: "new_lead",
                goals: String(form.get("goals")) || undefined,
                createdAt: new Date().toISOString(),
              };
              setLeads((prev) => [newLead, ...prev]);
              setCreateOpen(false);
              toast.success("Lead added");
            }}
          >
            <div className="space-y-1.5"><Label>Name</Label><Input name="name" required /></div>
            <div className="space-y-1.5"><Label>Email</Label><Input name="email" type="email" /></div>
            <div className="space-y-1.5">
              <Label>Source</Label>
              <Select name="source" defaultValue="referral"><SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="referral">Referral</SelectItem>
                  <SelectItem value="instagram">Instagram</SelectItem>
                  <SelectItem value="website">Website</SelectItem>
                  <SelectItem value="walk_in">Walk-in</SelectItem>
                  <SelectItem value="google">Google</SelectItem>
                  <SelectItem value="event">Event</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>Goals</Label><Textarea name="goals" rows={2} /></div>
            <Button type="submit" className="w-full">Add lead</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Column({ stage, leads, onOpen }: { stage: { id: LeadStage; label: string }; leads: Lead[]; onOpen: (l: Lead) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: `col::${stage.id}` });
  const value = leads.reduce((s, l) => s + (l.expectedValueCents ?? 0), 0);
  return (
    <div ref={setNodeRef} className={cn("flex min-h-40 flex-col gap-2 rounded-2xl bg-secondary/50 p-2.5", isOver && "ring-2 ring-lime")}>
      <div className="flex items-center justify-between px-1">
        <p className="text-xs font-semibold">{stage.label}</p>
        <Badge variant="outline">{leads.length}</Badge>
      </div>
      {value > 0 && <p className="px-1 text-[11px] text-muted-foreground">{formatCurrency(value)}</p>}
      <div className="space-y-2">
        {leads.map((l) => <DraggableLead key={l.id} lead={l} onOpen={onOpen} />)}
      </div>
    </div>
  );
}

function DraggableLead({ lead, onOpen }: { lead: Lead; onOpen: (l: Lead) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: `lead::${lead.id}` });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={() => onOpen(lead)}
      style={{ transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined }}
      className={cn("cursor-grab active:cursor-grabbing", isDragging && "opacity-40")}
    >
      <LeadCardContent lead={lead} />
    </div>
  );
}

function LeadCardContent({ lead }: { lead: Lead }) {
  return (
    <Card className="hover:border-lime/60">
      <CardContent className="space-y-1.5 p-3">
        <p className="text-sm font-semibold">{lead.fullName}</p>
        <p className="text-[11px] capitalize text-muted-foreground">{lead.source.replace("_", " ")}</p>
        {lead.expectedValueCents && <p className="tabular text-xs font-medium text-lime-foreground dark:text-lime">{formatCurrency(lead.expectedValueCents)}</p>}
        {lead.followUpDate && <p className="text-[11px] text-muted-foreground">Follow up {formatDate(lead.followUpDate)}</p>}
      </CardContent>
    </Card>
  );
}
