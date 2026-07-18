import Link from "next/link";
import {
  ArrowRight, Sparkles, Users, Dumbbell, MessageSquare, CreditCard, BarChart3,
  Workflow, CalendarDays, ShieldCheck, Zap, TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Logo } from "@/components/shared/logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";

const FEATURES = [
  { icon: Dumbbell, title: "Drag-and-drop programming", desc: "Build multi-week programs with supersets, circuits, tempo, and progression rules — then reuse them as templates." },
  { icon: Users, title: "Client command center", desc: "Every check-in, workout, note, and payment in one profile, with an engagement score that explains itself." },
  { icon: MessageSquare, title: "Built-in messaging", desc: "Text, photo, video, and voice-note conversations with read receipts and saved replies." },
  { icon: CalendarDays, title: "Scheduling that self-serves", desc: "Availability, self-booking, reminders, and time zones handled automatically." },
  { icon: CreditCard, title: "Stripe Connect payments", desc: "Subscriptions, session packs, trials, and discount codes with a real revenue dashboard." },
  { icon: Workflow, title: "Visual automations", desc: "Trigger → condition → action workflows that catch missed workouts and failed payments before they become churn." },
  { icon: BarChart3, title: "Business analytics", desc: "MRR, retention, adherence, and lead conversion in one clear view." },
  { icon: Sparkles, title: "AI coaching assistant", desc: "Draft programs, summaries, and messages — you approve every word before a client sees it." },
];

const STATS = [
  { value: "12,400+", label: "Workouts logged monthly" },
  { value: "94%", label: "Average check-in completion" },
  { value: "3.1x", label: "Faster program building" },
];

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6">
        <Logo />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button variant="ghost" asChild><Link href="/login">Sign in</Link></Button>
          <Button asChild><Link href="/onboarding">Start free trial</Link></Button>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-6 pb-20 pt-10 sm:pt-16">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <Badge variant="lime" className="mb-5">
              <Sparkles className="size-3" /> AI-powered coaching OS
            </Badge>
            <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Run your entire coaching business — <span className="text-lime-foreground dark:text-lime">without losing the coaching</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">
              Programming, check-ins, messaging, scheduling, and payments in one platform built for personal trainers and hybrid coaches. AI drafts the busywork; you approve everything before it reaches a client.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" asChild><Link href="/onboarding">Start your free trial <ArrowRight /></Link></Button>
              <Button size="lg" variant="outline" asChild><Link href="/login">See a live demo</Link></Button>
            </div>
            <div className="mt-10 grid grid-cols-3 gap-6 border-t border-border pt-6">
              {STATS.map((s) => (
                <div key={s.label}>
                  <p className="font-display text-2xl font-bold tabular sm:text-3xl">{s.value}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{s.label}</p>
                </div>
              ))}
            </div>
          </div>

          <Card className="relative overflow-hidden border-border/60 shadow-xl">
            <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-lime via-info to-lime" />
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-muted-foreground">Today&apos;s snapshot</p>
                <Badge variant="success"><TrendingUp className="size-3" /> +4.2%</Badge>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4">
                <div className="rounded-xl bg-secondary p-4">
                  <p className="text-xs text-muted-foreground">Active clients</p>
                  <p className="font-display text-3xl font-bold tabular">42</p>
                </div>
                <div className="rounded-xl bg-secondary p-4">
                  <p className="text-xs text-muted-foreground">MRR</p>
                  <p className="font-display text-3xl font-bold tabular">$11.2k</p>
                </div>
                <div className="rounded-xl bg-secondary p-4">
                  <p className="text-xs text-muted-foreground">Check-ins due</p>
                  <p className="font-display text-3xl font-bold tabular">6</p>
                </div>
                <div className="rounded-xl bg-secondary p-4">
                  <p className="text-xs text-muted-foreground">At-risk clients</p>
                  <p className="font-display text-3xl font-bold tabular text-destructive">2</p>
                </div>
              </div>
              <div className="mt-4 space-y-2 rounded-xl border border-border p-3">
                <div className="flex items-center gap-2 text-sm">
                  <span className="size-2 rounded-full bg-success" /> Marcus Johnson hit a new squat PR
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <span className="size-2 rounded-full bg-warning" /> Priya Patel missed 2 workouts this week
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <span className="size-2 rounded-full bg-destructive" /> Payment failed for David Kim
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="border-y border-border bg-secondary/40 py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-bold tracking-tight">Everything a modern coaching business needs</h2>
            <p className="mt-2 text-muted-foreground">One platform for the coaching, the business operations, and the busywork in between.</p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <Card key={f.title} className="h-full">
                <CardContent className="p-5">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-lime/20">
                    <f.icon className="size-5 text-lime-foreground dark:text-lime" />
                  </div>
                  <h3 className="mt-4 text-sm font-semibold">{f.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20">
        <Card className="overflow-hidden bg-primary text-primary-foreground">
          <CardContent className="flex flex-col items-start justify-between gap-6 p-8 sm:flex-row sm:items-center sm:p-12">
            <div>
              <div className="flex items-center gap-2 text-sm font-medium opacity-80"><ShieldCheck className="size-4" /> Trainer-approved AI, private client data, MFA-secured accounts</div>
              <h2 className="mt-3 font-display text-2xl font-bold sm:text-3xl">Ready to run your business on Forma?</h2>
            </div>
            <Button size="lg" variant="lime" asChild><Link href="/onboarding">Start free trial <Zap /></Link></Button>
          </CardContent>
        </Card>
      </section>

      <footer className="border-t border-border py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-6 text-sm text-muted-foreground sm:flex-row">
          <Logo className="scale-90" />
          <p>© {new Date().getFullYear()} Forma. Built for trainers who&apos;d rather coach than do paperwork.</p>
        </div>
      </footer>
    </div>
  );
}
