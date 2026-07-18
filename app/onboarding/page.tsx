"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Check, ChevronRight, ChevronLeft, Upload, CreditCard, Clock, Users, Dumbbell,
  UserPlus, Building2, Award, Palette, Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/shared/logo";

const SPECIALTIES = ["Strength Training", "Hypertrophy", "Powerlifting", "Weight Loss", "Endurance", "Mobility", "Nutrition Coaching", "Sports Performance", "Postpartum", "Senior Fitness", "Injury Rehab", "Bodybuilding"];
const PLANS = [
  { id: "starter", name: "Starter", price: "$39/mo", clients: "Up to 15 clients", features: ["Programming & check-ins", "Messaging", "Basic analytics"] },
  { id: "growth", name: "Growth", price: "$79/mo", clients: "Up to 50 clients", features: ["Everything in Starter", "Automations", "AI assistant", "Payments (Stripe Connect)"], recommended: true },
  { id: "scale", name: "Scale", price: "$149/mo", clients: "Unlimited clients", features: ["Everything in Growth", "Team seats", "Multi-location", "Priority support"] },
];

const STEPS = [
  { id: "profile", label: "Professional profile", icon: Building2 },
  { id: "business", label: "Business info", icon: Building2 },
  { id: "specialties", label: "Specialties", icon: Dumbbell },
  { id: "certifications", label: "Certifications", icon: Award },
  { id: "branding", label: "Logo & brand colors", icon: Palette },
  { id: "plan", label: "Subscription plan", icon: Sparkles },
  { id: "stripe", label: "Connect Stripe", icon: CreditCard },
  { id: "availability", label: "Set availability", icon: Clock },
  { id: "import", label: "Import clients", icon: Users },
  { id: "program", label: "Create first program", icon: Dumbbell },
  { id: "invite", label: "Invite first client", icon: UserPlus },
] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const [stepIndex, setStepIndex] = React.useState(0);
  const [completed, setCompleted] = React.useState<Set<string>>(new Set());
  const [specialties, setSpecialties] = React.useState<string[]>(["Strength Training", "Hypertrophy"]);
  const [plan, setPlan] = React.useState("growth");
  const [brandColor, setBrandColor] = React.useState("#B7F34A");
  const [stripeConnected, setStripeConnected] = React.useState(false);

  const step = STEPS[stepIndex]!;
  const progress = Math.round(((stepIndex) / (STEPS.length - 1)) * 100);

  function markDoneAndNext() {
    setCompleted((prev) => new Set(prev).add(step.id));
    if (stepIndex < STEPS.length - 1) setStepIndex((i) => i + 1);
    else {
      toast.success("Onboarding complete!", { description: "Your trainer dashboard is ready." });
      router.push("/dashboard");
    }
  }

  return (
    <div className="flex min-h-dvh bg-background">
      <aside className="hidden w-72 shrink-0 flex-col border-r border-border bg-secondary/30 px-5 py-6 lg:flex">
        <Logo className="mb-8" />
        <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Setup checklist</p>
        <ol className="space-y-1">
          {STEPS.map((s, i) => {
            const done = completed.has(s.id);
            const active = i === stepIndex;
            return (
              <li key={s.id}>
                <button
                  onClick={() => setStepIndex(i)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                    active ? "bg-card font-semibold shadow-sm" : "text-muted-foreground hover:bg-card/60"
                  )}
                >
                  <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px]", done ? "border-success bg-success text-white" : active ? "border-lime" : "border-border")}>
                    {done ? <Check className="size-3" /> : i + 1}
                  </span>
                  {s.label}
                </button>
              </li>
            );
          })}
        </ol>
      </aside>

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl px-6 py-10">
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <Logo />
          </div>
          <div className="mb-8">
            <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
              <span>Step {stepIndex + 1} of {STEPS.length}</span>
              <span>{progress}% complete</span>
            </div>
            <Progress value={progress} />
          </div>

          <Card>
            <CardContent className="p-6 sm:p-8">
              {step.id === "profile" && (
                <StepShell title="Create your professional profile" desc="This is what clients see when they land on your booking page.">
                  <Field label="Full name"><Input defaultValue="Jordan Reyes" /></Field>
                  <Field label="Headline"><Input defaultValue="Strength & physique coach for busy professionals" /></Field>
                  <Field label="Bio"><Textarea rows={4} defaultValue="12 years coaching lifters from their first squat to their first meet. I build programs around your schedule, not the other way around." /></Field>
                  <Field label="Profile photo">
                    <button className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-dashed border-border text-muted-foreground hover:border-lime hover:text-foreground">
                      <Upload className="size-5" />
                    </button>
                  </Field>
                </StepShell>
              )}

              {step.id === "business" && (
                <StepShell title="Business information" desc="Used on invoices, client contracts, and your booking page.">
                  <Field label="Business name"><Input defaultValue="Reyes Performance Coaching" /></Field>
                  <Field label="Business email"><Input defaultValue="jordan@ironcollective.co" /></Field>
                  <div className="grid grid-cols-2 gap-4">
                    <Field label="City"><Input defaultValue="Austin" /></Field>
                    <Field label="State"><Input defaultValue="TX" /></Field>
                  </div>
                  <Field label="Coaching modality"><Input defaultValue="Online + Hybrid" /></Field>
                </StepShell>
              )}

              {step.id === "specialties" && (
                <StepShell title="Select your coaching specialties" desc="Helps match the right AI suggestions and lead intake forms to your practice.">
                  <div className="flex flex-wrap gap-2">
                    {SPECIALTIES.map((s) => {
                      const active = specialties.includes(s);
                      return (
                        <button
                          key={s}
                          onClick={() => setSpecialties((prev) => (active ? prev.filter((x) => x !== s) : [...prev, s]))}
                          className={cn(
                            "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
                            active ? "border-lime bg-lime/20 text-lime-foreground dark:text-lime" : "border-border text-muted-foreground hover:border-foreground/30"
                          )}
                        >
                          {s}
                        </button>
                      );
                    })}
                  </div>
                </StepShell>
              )}

              {step.id === "certifications" && (
                <StepShell title="Add your certifications" desc="Builds trust with prospective clients on your public profile.">
                  <div className="space-y-3">
                    {[{ name: "CSCS", issuer: "NSCA", year: "2015" }, { name: "Precision Nutrition L1", issuer: "Precision Nutrition", year: "2018" }].map((c) => (
                      <div key={c.name} className="flex items-center justify-between rounded-xl border border-border p-3">
                        <div className="flex items-center gap-3">
                          <Award className="size-4 text-lime-foreground dark:text-lime" />
                          <div>
                            <p className="text-sm font-medium">{c.name}</p>
                            <p className="text-xs text-muted-foreground">{c.issuer} · {c.year}</p>
                          </div>
                        </div>
                        <Badge variant="success">Verified</Badge>
                      </div>
                    ))}
                    <Button variant="outline" className="w-full">+ Add another certification</Button>
                  </div>
                </StepShell>
              )}

              {step.id === "branding" && (
                <StepShell title="Upload your logo & choose brand colors" desc="Your brand shows up on the client app, invoices, and booking page.">
                  <Field label="Logo">
                    <button className="flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-dashed border-border text-muted-foreground hover:border-lime hover:text-foreground">
                      <Upload className="size-5" />
                    </button>
                  </Field>
                  <Field label="Brand accent color">
                    <div className="flex items-center gap-3">
                      {["#B7F34A", "#3976F6", "#F59E0B", "#22C55E", "#EF4444"].map((c) => (
                        <button key={c} onClick={() => setBrandColor(c)} className={cn("size-9 rounded-full border-2", brandColor === c ? "border-foreground" : "border-transparent")} style={{ backgroundColor: c }} />
                      ))}
                    </div>
                  </Field>
                </StepShell>
              )}

              {step.id === "plan" && (
                <StepShell title="Choose your subscription plan" desc="You can change plans anytime from Settings.">
                  <div className="grid gap-3 sm:grid-cols-3">
                    {PLANS.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => setPlan(p.id)}
                        className={cn("relative rounded-2xl border p-4 text-left transition-colors", plan === p.id ? "border-lime bg-lime/10" : "border-border hover:border-foreground/30")}
                      >
                        {p.recommended && <Badge variant="lime" className="absolute -top-2.5 right-3">Recommended</Badge>}
                        <p className="text-sm font-semibold">{p.name}</p>
                        <p className="mt-1 font-display text-2xl font-bold">{p.price}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{p.clients}</p>
                        <ul className="mt-3 space-y-1">
                          {p.features.map((f) => (
                            <li key={f} className="flex items-start gap-1.5 text-xs text-muted-foreground"><Check className="mt-0.5 size-3 shrink-0 text-success" />{f}</li>
                          ))}
                        </ul>
                      </button>
                    ))}
                  </div>
                </StepShell>
              )}

              {step.id === "stripe" && (
                <StepShell title="Connect Stripe" desc="Required to collect payments from clients directly through Forma.">
                  <div className="flex items-center justify-between rounded-2xl border border-border p-5">
                    <div className="flex items-center gap-3">
                      <div className="flex size-11 items-center justify-center rounded-xl bg-[#635bff]/10">
                        <CreditCard className="size-5 text-[#635bff]" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">Stripe Connect</p>
                        <p className="text-xs text-muted-foreground">{stripeConnected ? "Connected — charges enabled" : "Not connected"}</p>
                      </div>
                    </div>
                    <Button variant={stripeConnected ? "outline" : "default"} onClick={() => setStripeConnected(true)}>
                      {stripeConnected ? "Reconnect" : "Connect Stripe"}
                    </Button>
                  </div>
                  {!stripeConnected && <p className="mt-3 text-xs text-muted-foreground">You can skip this step and connect Stripe later from Settings → Payments — but you won&apos;t be able to collect payments until it&apos;s connected.</p>}
                </StepShell>
              )}

              {step.id === "availability" && (
                <StepShell title="Set your weekly availability" desc="Clients can only self-book inside these windows.">
                  <div className="space-y-2">
                    {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].map((d, i) => (
                      <div key={d} className="flex items-center justify-between rounded-xl border border-border px-4 py-2.5">
                        <span className="text-sm font-medium">{d}</span>
                        <span className="text-sm text-muted-foreground tabular">{i % 2 === 0 ? "6:00 AM – 12:00 PM" : "6:00 AM – 12:00 PM, 4:00 PM – 7:00 PM"}</span>
                      </div>
                    ))}
                  </div>
                </StepShell>
              )}

              {step.id === "import" && (
                <StepShell title="Import your existing clients" desc="Upload a CSV or add clients one by one — you can also skip and do this later.">
                  <button className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border p-10 text-muted-foreground hover:border-lime hover:text-foreground">
                    <Upload className="size-6" />
                    <span className="text-sm font-medium">Drop a CSV file or click to browse</span>
                    <span className="text-xs">Name, email, phone, goals</span>
                  </button>
                </StepShell>
              )}

              {step.id === "program" && (
                <StepShell title="Create your first program" desc="Start from a template — you can fully customize it in the workout builder.">
                  <div className="grid gap-3 sm:grid-cols-2">
                    {["Foundations — Full Body", "Upper/Lower Hypertrophy", "Fat Loss Foundations", "Powerlifting Meet Prep"].map((t) => (
                      <button key={t} className="flex items-center gap-3 rounded-xl border border-border p-3.5 text-left hover:border-lime">
                        <Dumbbell className="size-4 text-lime-foreground dark:text-lime" />
                        <span className="text-sm font-medium">{t}</span>
                      </button>
                    ))}
                  </div>
                </StepShell>
              )}

              {step.id === "invite" && (
                <StepShell title="Invite your first client" desc="They'll get an email invite to download the client app and get started.">
                  <div className="grid grid-cols-2 gap-4">
                    <Field label="Client name"><Input placeholder="Alex Rivera" /></Field>
                    <Field label="Email"><Input placeholder="alex@email.com" type="email" /></Field>
                  </div>
                </StepShell>
              )}

              <div className="mt-8 flex items-center justify-between border-t border-border pt-5">
                <Button variant="ghost" disabled={stepIndex === 0} onClick={() => setStepIndex((i) => Math.max(0, i - 1))}>
                  <ChevronLeft /> Back
                </Button>
                <div className="flex gap-2">
                  {stepIndex < STEPS.length - 1 && (
                    <Button variant="ghost" onClick={() => setStepIndex((i) => i + 1)}>Skip for now</Button>
                  )}
                  <Button onClick={markDoneAndNext}>
                    {stepIndex === STEPS.length - 1 ? "Finish setup" : "Continue"} <ChevronRight />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function StepShell({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
  return (
    <div>
      <h1 className="font-display text-xl font-bold">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{desc}</p>
      <div className="mt-6 space-y-4">{children}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
