import Link from "next/link";
import {
  ArrowRight, Sparkles, Users, Dumbbell, MessageSquare, CreditCard, BarChart3,
  Workflow, CalendarDays, ShieldCheck, Zap, TrendingUp, User, Building2, Flame,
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
  { icon: Sparkles, title: "AI coaching assistant", desc: "Draft programs, summaries, and messages — you approve every word before anyone sees it." },
];

const STATS = [
  { value: "12,400+", label: "Workouts logged monthly" },
  { value: "94%", label: "Average check-in completion" },
  { value: "3.1×", label: "Faster program building" },
];

export default function LandingPage() {
  return (
    <div className="min-h-dvh overflow-hidden bg-background">
      <header className="relative z-10 mx-auto flex h-20 max-w-7xl items-center justify-between px-6">
        <Logo />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button variant="ghost" asChild><Link href="/login">Sign in</Link></Button>
          <Button variant="lime" asChild><Link href="/onboarding">Get started</Link></Button>
        </div>
      </header>

      <section className="relative px-6 pb-16 pt-10 sm:pt-16">
        <div className="pointer-events-none absolute -left-40 -top-40 size-[520px] rounded-full bg-lime/25 blur-[120px]" />
        <div className="pointer-events-none absolute -right-24 top-40 size-[420px] rounded-full opacity-30 blur-[110px] power-gradient" />

        <div className="relative mx-auto max-w-7xl">
          <Badge variant="power" className="mb-6 gap-1.5 py-1">
            <Flame className="size-3" /> Built to move fast
          </Badge>
          <h1 className="text-display-black max-w-4xl text-5xl leading-[0.98] sm:text-6xl lg:text-7xl">
            Train yourself. Coach a roster.
            <br />
            <span className="text-lime-foreground dark:text-lime">Same engine, full send.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-muted-foreground">
            Forma is the training platform for one athlete or a whole client list. Log your own workouts and hit PRs solo, or run programming, check-ins, messaging, scheduling, and payments for every client you coach — AI drafts the busywork, you approve everything.
          </p>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 sm:max-w-2xl">
            <Link href="/onboarding?as=individual" className="group">
              <Card className="hover-lift press-scale h-full border-2 hover:border-lime">
                <CardContent className="p-6">
                  <div className="flex size-11 items-center justify-center rounded-xl lime-gradient">
                    <User className="size-5 text-lime-foreground" />
                  </div>
                  <p className="mt-4 text-lg font-extrabold tracking-tight">Train yourself</p>
                  <p className="mt-1.5 text-sm text-muted-foreground">Pick a program, log every set, track progress — no coach required.</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-lime-foreground dark:text-lime">
                    Start solo <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
                  </span>
                </CardContent>
              </Card>
            </Link>
            <Link href="/onboarding?as=trainer" className="group">
              <Card className="hover-lift press-scale h-full border-2 hover:border-foreground/30">
                <CardContent className="p-6">
                  <div className="flex size-11 items-center justify-center rounded-xl bg-foreground">
                    <Building2 className="size-5 text-background" />
                  </div>
                  <p className="mt-4 text-lg font-extrabold tracking-tight">Coach clients, or run a gym</p>
                  <p className="mt-1.5 text-sm text-muted-foreground">Programming, payments, and business tools for trainers and teams.</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold">
                    Set up your business <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
                  </span>
                </CardContent>
              </Card>
            </Link>
          </div>

          <div className="mt-10 flex flex-wrap gap-3">
            <Button size="lg" variant="outline" asChild><Link href="/login">See a live demo</Link></Button>
          </div>

          <div className="mt-14 grid grid-cols-3 gap-6 border-t-2 border-border pt-6 sm:max-w-2xl">
            {STATS.map((s) => (
              <div key={s.label}>
                <p className="text-display-black text-3xl tabular sm:text-4xl">{s.value}</p>
                <p className="mt-0.5 text-xs font-medium text-muted-foreground">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="relative px-6 pb-20">
        <div className="mx-auto max-w-7xl">
          <Card className="relative overflow-hidden border-2 border-border/60 shadow-xl">
            <div className="absolute inset-x-0 top-0 h-1.5 lime-gradient" />
            <CardContent className="p-6 sm:p-8">
              <div className="flex items-center justify-between">
                <p className="eyebrow text-muted-foreground">Today&apos;s snapshot</p>
                <Badge variant="success"><TrendingUp className="size-3" /> +4.2%</Badge>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-xl bg-secondary p-4">
                  <p className="text-xs font-medium text-muted-foreground">Active clients</p>
                  <p className="text-display-black text-3xl tabular">42</p>
                </div>
                <div className="rounded-xl bg-secondary p-4">
                  <p className="text-xs font-medium text-muted-foreground">MRR</p>
                  <p className="text-display-black text-3xl tabular">$11.2k</p>
                </div>
                <div className="rounded-xl bg-secondary p-4">
                  <p className="text-xs font-medium text-muted-foreground">Check-ins due</p>
                  <p className="text-display-black text-3xl tabular">6</p>
                </div>
                <div className="rounded-xl bg-secondary p-4">
                  <p className="text-xs font-medium text-muted-foreground">At-risk clients</p>
                  <p className="text-display-black text-3xl tabular text-destructive">2</p>
                </div>
              </div>
              <div className="mt-5 grid gap-2 sm:grid-cols-3">
                <div className="stripe-accent flex items-center gap-2 rounded-lg bg-secondary py-2 pl-4 pr-3 text-sm">
                  <span className="size-2 rounded-full bg-success" /> Marcus Johnson hit a new squat PR
                </div>
                <div className="flex items-center gap-2 rounded-lg bg-secondary py-2 px-3 text-sm">
                  <span className="size-2 rounded-full bg-warning" /> Priya Patel missed 2 workouts this week
                </div>
                <div className="flex items-center gap-2 rounded-lg bg-secondary py-2 px-3 text-sm">
                  <span className="size-2 rounded-full bg-destructive" /> Payment failed for David Kim
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="border-y-2 border-border bg-secondary/40 py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="max-w-2xl">
            <p className="eyebrow text-lime-foreground dark:text-lime">Everything, one platform</p>
            <h2 className="text-display-black mt-2 text-3xl sm:text-4xl">Built for the rep and the roster</h2>
            <p className="mt-2 text-muted-foreground">Whether it&apos;s just you or your whole client list, the same tools carry the weight.</p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <Card key={f.title} className="hover-lift h-full border-2">
                <CardContent className="p-5">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-lime/20">
                    <f.icon className="size-5 text-lime-foreground dark:text-lime" />
                  </div>
                  <h3 className="mt-4 text-sm font-bold">{f.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20">
        <Card className="overflow-hidden border-none bg-primary text-primary-foreground">
          <CardContent className="flex flex-col items-start justify-between gap-6 p-8 sm:flex-row sm:items-center sm:p-12">
            <div>
              <div className="flex items-center gap-2 text-sm font-medium opacity-80"><ShieldCheck className="size-4" /> Trainer-approved AI, private data, MFA-secured accounts</div>
              <h2 className="text-display-black mt-3 text-2xl sm:text-3xl">Ready to move? Pick your lane.</h2>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button size="lg" variant="outline" className="border-white/20 bg-transparent text-white hover:bg-white/10" asChild>
                <Link href="/onboarding?as=individual">Train yourself</Link>
              </Button>
              <Button size="lg" variant="lime" asChild><Link href="/onboarding?as=trainer">Run my business <Zap /></Link></Button>
            </div>
          </CardContent>
        </Card>
      </section>

      <footer className="border-t border-border py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-6 text-sm text-muted-foreground sm:flex-row">
          <Logo className="scale-90" />
          <p>© {new Date().getFullYear()} Forma. For every rep, solo or coached.</p>
        </div>
      </footer>
    </div>
  );
}
