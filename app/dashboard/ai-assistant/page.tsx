"use client";

import * as React from "react";
import { Sparkles, Info, AlertTriangle, ShieldAlert, Check, Pencil, X, Database } from "lucide-react";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import { ASSISTANT_ACTIONS, generateDraft, type AssistantActionId, type AssistantDraft } from "@/lib/ai/assistant";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const CONFIDENCE_STYLE = {
  high: { label: "High confidence", variant: "success" as const },
  medium: { label: "Medium confidence", variant: "warning" as const },
  low: { label: "Low confidence", variant: "destructive" as const },
};

export default function AIAssistantPage() {
  const { trainerId } = useSession();
  const tid = trainerId ?? "trainer_jordan";
  const clients = repo.getClients(tid);

  const [actionId, setActionId] = React.useState<AssistantActionId>("draft_message");
  const [clientId, setClientId] = React.useState<string | undefined>(clients[0]?.id);
  const [extraInput, setExtraInput] = React.useState("");
  const [draft, setDraft] = React.useState<AssistantDraft | null>(null);
  const [editableText, setEditableText] = React.useState("");
  const [editing, setEditing] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  const action = ASSISTANT_ACTIONS.find((a) => a.id === actionId)!;

  function run() {
    setLoading(true);
    setDraft(null);
    setTimeout(() => {
      const result = generateDraft(actionId, action.needsClient ? clientId : undefined, extraInput);
      setDraft(result);
      setEditableText(result.draft);
      setEditing(false);
      setLoading(false);
    }, 550);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 font-display text-2xl font-bold tracking-tight"><Sparkles className="size-6 text-lime-foreground dark:text-lime" /> AI Coaching Assistant</h1>
        <p className="mt-1 text-sm text-muted-foreground">Every suggestion is a draft grounded in real client data. Nothing is sent or applied without your approval.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit">
          <CardContent className="space-y-4 p-4">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">What do you need?</p>
              <div className="space-y-1.5">
                {ASSISTANT_ACTIONS.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => { setActionId(a.id); setDraft(null); }}
                    className={cn("w-full rounded-xl border p-2.5 text-left transition-colors", actionId === a.id ? "border-lime bg-lime/10" : "border-border hover:border-foreground/20")}
                  >
                    <p className="text-sm font-medium">{a.label}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{a.description}</p>
                  </button>
                ))}
              </div>
            </div>

            {action.needsClient && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase text-muted-foreground">Client</p>
                <Select value={clientId} onValueChange={setClientId}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}

            {(actionId === "notes_to_workout" || actionId === "draft_program") && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase text-muted-foreground">{actionId === "notes_to_workout" ? "Paste your notes" : "Describe the goal"}</p>
                <Textarea rows={4} value={extraInput} onChange={(e) => setExtraInput(e.target.value)} placeholder={actionId === "notes_to_workout" ? "3 sets squat, 3x8 bench, superset rows and curls..." : "e.g. fat loss for a busy beginner, 3 days/week"} />
              </div>
            )}

            <Button className="w-full" onClick={run} disabled={loading}>
              <Sparkles className="size-4" /> {loading ? "Generating…" : "Generate draft"}
            </Button>
          </CardContent>
        </Card>

        <Card className="min-h-[420px]">
          <CardContent className="p-5">
            {!draft && !loading && (
              <div className="flex h-96 flex-col items-center justify-center gap-2 text-center text-muted-foreground">
                <Sparkles className="size-8" />
                <p className="text-sm">Choose an action and generate a draft to get started.</p>
              </div>
            )}
            {loading && (
              <div className="flex h-96 flex-col items-center justify-center gap-3 text-center text-muted-foreground">
                <div className="size-8 animate-spin rounded-full border-2 border-lime border-t-transparent" />
                <p className="text-sm">Reviewing client data…</p>
              </div>
            )}
            {draft && !loading && (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Badge variant="lime" className="mb-2">AI Draft — requires your approval</Badge>
                    <h2 className="font-display text-lg font-bold">{draft.title}</h2>
                  </div>
                  <Badge variant={CONFIDENCE_STYLE[draft.confidence].variant}>{CONFIDENCE_STYLE[draft.confidence].label}</Badge>
                </div>

                {editing ? (
                  <Textarea rows={8} value={editableText} onChange={(e) => setEditableText(e.target.value)} />
                ) : (
                  <div className="whitespace-pre-line rounded-2xl bg-secondary p-4 text-sm leading-relaxed">{editableText}</div>
                )}

                {draft.reasoning && (
                  <div className="flex gap-2 rounded-xl border border-border p-3 text-sm">
                    <Info className="mt-0.5 size-4 shrink-0 text-info" />
                    <div>
                      <p className="font-medium">Why this suggestion</p>
                      <p className="mt-0.5 text-muted-foreground">{draft.reasoning}</p>
                    </div>
                  </div>
                )}

                {draft.sourceData.length > 0 && (
                  <div>
                    <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase text-muted-foreground"><Database className="size-3.5" /> Client data used</p>
                    <div className="flex flex-wrap gap-1.5">
                      {draft.sourceData.map((s) => <Badge key={s} variant="outline">{s}</Badge>)}
                    </div>
                  </div>
                )}

                {draft.uncertaintyNotice && (
                  <div className="flex gap-2 rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm text-warning">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {draft.uncertaintyNotice}
                  </div>
                )}

                {draft.medicalNotice && (
                  <div className="flex gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                    <ShieldAlert className="mt-0.5 size-4 shrink-0" /> This client has a physical limitation on file. This assistant does not diagnose or provide medical advice — confirm any programming changes are appropriate, and refer to a medical professional or physical therapist when in doubt.
                  </div>
                )}

                <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                  <Button onClick={() => { toast.success("Draft approved and applied"); }}><Check className="size-4" /> Approve & use</Button>
                  <Button variant="outline" onClick={() => setEditing((e) => !e)}><Pencil className="size-4" /> {editing ? "Done editing" : "Edit"}</Button>
                  <Button variant="ghost" onClick={() => setDraft(null)}><X className="size-4" /> Discard</Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
