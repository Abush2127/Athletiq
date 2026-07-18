"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { ClipboardCheck, Plus, Trash2, Sparkles } from "lucide-react";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import { WEEKLY_CHECKIN_FORM } from "@/lib/data/seed-checkins";
import type { CheckIn, CheckInFormField, CheckInFieldType } from "@/lib/types/domain";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { initials, relativeTime } from "@/lib/utils";
import { toast } from "sonner";

const FIELD_TYPES: CheckInFieldType[] = ["short_text", "long_text", "number", "yes_no", "multiple_choice", "rating_scale", "weight", "measurements", "sleep", "energy", "stress", "hunger", "soreness", "satisfaction", "progress_photo"];

export default function CheckInsPage() {
  return (
    <React.Suspense fallback={null}>
      <CheckInsContent />
    </React.Suspense>
  );
}

function CheckInsContent() {
  const searchParams = useSearchParams();
  const { trainerId } = useSession();
  const tid = trainerId ?? "trainer_jordan";
  const [pending, setPending] = React.useState<CheckIn[]>(() => repo.getPendingCheckIns(tid));
  const [selected, setSelected] = React.useState<CheckIn | null>(null);
  const [comment, setComment] = React.useState("");
  const [builderOpen, setBuilderOpen] = React.useState(searchParams.get("create") === "1");
  const [fields, setFields] = React.useState<CheckInFormField[]>(WEEKLY_CHECKIN_FORM.fields.slice(0, 3));
  const [formName, setFormName] = React.useState("New Check-In Form");

  const templates = repo.getCheckInForms(tid);

  function markReviewed(ci: CheckIn) {
    setPending((prev) => prev.filter((c) => c.id !== ci.id));
    setSelected(null);
    setComment("");
    toast.success("Check-in reviewed", { description: "Your comment was saved for the client." });
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Check-ins</h1>
          <p className="mt-1 text-sm text-muted-foreground">{pending.length} awaiting review</p>
        </div>
        <Button onClick={() => setBuilderOpen(true)}><Plus /> New form</Button>
      </div>

      <Tabs defaultValue="review">
        <TabsList>
          <TabsTrigger value="review">To review ({pending.length})</TabsTrigger>
          <TabsTrigger value="templates">Form templates</TabsTrigger>
        </TabsList>

        <TabsContent value="review" className="space-y-3">
          {pending.length === 0 && (
            <Card><CardContent className="flex flex-col items-center gap-2 p-14 text-center">
              <ClipboardCheck className="size-8 text-success" />
              <p className="font-medium">All check-ins reviewed</p>
            </CardContent></Card>
          )}
          {pending.map((ci) => {
            const client = repo.getClient(ci.clientId);
            if (!client) return null;
            return (
              <Card key={ci.id} className="cursor-pointer transition-colors hover:border-lime/60" onClick={() => setSelected(ci)}>
                <CardContent className="flex items-center gap-3 p-4">
                  <Avatar><AvatarFallback>{initials(client.name)}</AvatarFallback></Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{client.name}</p>
                    <p className="text-xs text-muted-foreground">{ci.formName} · submitted {relativeTime(ci.submittedAt!)}</p>
                  </div>
                  <Badge variant="warning">Needs review</Badge>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>

        <TabsContent value="templates" className="grid gap-3 sm:grid-cols-2">
          {templates.map((f) => (
            <Card key={f.id}>
              <CardHeader><CardTitle className="text-base">{f.name}</CardTitle></CardHeader>
              <CardContent className="pt-1">
                <p className="text-xs text-muted-foreground capitalize">{f.recurrence} · {f.fields.length} fields</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {f.fields.slice(0, 4).map((field) => <Badge key={field.id} variant="outline">{field.label}</Badge>)}
                  {f.fields.length > 4 && <Badge variant="outline">+{f.fields.length - 4} more</Badge>}
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
          {selected && (() => {
            const client = repo.getClient(selected.clientId)!;
            return (
              <>
                <DialogHeader>
                  <DialogTitle>{client.name} — {selected.formName}</DialogTitle>
                  <DialogDescription>Submitted {relativeTime(selected.submittedAt!)}</DialogDescription>
                </DialogHeader>
                <div className="space-y-3">
                  {selected.answers.map((a) => (
                    <div key={a.fieldId} className="rounded-xl bg-secondary p-3">
                      <p className="text-xs font-medium text-muted-foreground">{a.label}</p>
                      <p className="mt-0.5 text-sm font-medium">{a.valueNumber ?? a.valueText ?? "—"}</p>
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5">
                  <p className="text-sm font-medium">Your comment</p>
                  <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Great progress this week — let's keep..." rows={3} />
                  <Button variant="outline" size="sm" className="gap-1.5" onClick={() => { setComment("Nice work this week — your consistency is really showing. Let's keep building on this momentum."); toast.info("AI drafted a comment — review before sending"); }}>
                    <Sparkles className="size-3.5" /> Draft with AI
                  </Button>
                </div>
                <DialogFooter>
                  <Button onClick={() => markReviewed(selected)} className="w-full sm:w-auto">Save & mark reviewed</Button>
                </DialogFooter>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      <Dialog open={builderOpen} onOpenChange={setBuilderOpen}>
        <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Build a check-in form</DialogTitle>
            <DialogDescription>Mix and match field types, then save as a reusable template.</DialogDescription>
          </DialogHeader>
          <Input value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="Form name" />
          <div className="space-y-2">
            {fields.map((f, i) => (
              <div key={f.id} className="flex items-center gap-2 rounded-xl border border-border p-2.5">
                <Input value={f.label} onChange={(e) => setFields((prev) => prev.map((x, xi) => (xi === i ? { ...x, label: e.target.value } : x)))} className="h-8 flex-1" />
                <Select value={f.type} onValueChange={(v) => setFields((prev) => prev.map((x, xi) => (xi === i ? { ...x, type: v as CheckInFieldType } : x)))}>
                  <SelectTrigger className="h-8 w-40 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{FIELD_TYPES.map((t) => <SelectItem key={t} value={t} className="capitalize">{t.replace(/_/g, " ")}</SelectItem>)}</SelectContent>
                </Select>
                <Button variant="ghost" size="icon-sm" onClick={() => setFields((prev) => prev.filter((_, xi) => xi !== i))}><Trash2 className="size-3.5" /></Button>
              </div>
            ))}
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => setFields((prev) => [...prev, { id: `f_${Date.now()}`, label: "New question", type: "short_text", required: false }])}
            >
              <Plus className="size-3.5" /> Add field
            </Button>
          </div>
          <DialogFooter>
            <Button className="w-full sm:w-auto" onClick={() => { setBuilderOpen(false); toast.success(`"${formName}" saved as a template`); }}>Save template</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
