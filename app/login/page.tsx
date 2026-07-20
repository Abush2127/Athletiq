"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { initials } from "@/lib/utils";
import { Logo } from "@/components/shared/logo";
import { toast } from "sonner";

export default function LoginPage() {
  const router = useRouter();
  const { switchUser } = useSession();

  const trainers = repo.getTrainers().map((t) => t.user);
  const admin = repo.getGymAdmin();
  const sampleClients = repo.getClients().slice(0, 3);
  const individuals = repo.getIndividualClients();

  function loginAs(userId: string, role: string) {
    switchUser(userId);
    toast.success("Signed in", { description: "Demo mode — no password required." });
    router.push(role === "client" ? "/app" : "/dashboard");
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="flex h-16 items-center px-6">
        <Link href="/"><Logo /></Link>
      </header>

      <div className="mx-auto grid w-full max-w-5xl flex-1 gap-10 px-6 py-8 lg:grid-cols-2 lg:items-center">
        <Card className="order-2 lg:order-1">
          <CardContent className="p-6 sm:p-8">
            <h1 className="font-display text-2xl font-bold">Welcome back</h1>
            <p className="mt-1 text-sm text-muted-foreground">Sign in to your Forma account.</p>

            <form
              className="mt-6 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                loginAs("user_trainer_jordan", "trainer");
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" placeholder="you@studio.com" defaultValue="jordan@ironcollective.co" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" placeholder="••••••••" defaultValue="demopassword" />
              </div>
              <Button type="submit" size="lg" className="w-full">Sign in</Button>
            </form>

            <div className="mt-4 flex items-center gap-1.5 rounded-xl bg-secondary px-3 py-2 text-xs text-muted-foreground">
              <ShieldCheck className="size-3.5 shrink-0" />
              This is a portfolio demo — no real credentials are checked. Use any of the quick-access accounts to explore.
            </div>
          </CardContent>
        </Card>

        <div className="order-1 lg:order-2">
          <h2 className="font-display text-xl font-bold">Quick demo access</h2>
          <p className="mt-1 text-sm text-muted-foreground">Jump straight into a role to explore the product.</p>

          <div className="mt-4 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Gym admin</p>
            <button onClick={() => loginAs(admin.id, "gym_admin")} className="flex w-full items-center gap-3 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-lime">
              <Avatar><AvatarFallback className="bg-primary text-primary-foreground">{initials(admin.fullName)}</AvatarFallback></Avatar>
              <div>
                <p className="text-sm font-semibold">{admin.fullName}</p>
                <p className="text-xs text-muted-foreground">Owner, Iron Collective Performance</p>
              </div>
            </button>

            <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Trainers</p>
            {trainers.map((t) => (
              <button key={t.id} onClick={() => loginAs(t.id, "trainer")} className="flex w-full items-center gap-3 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-lime">
                <Avatar><AvatarFallback className="bg-lime text-lime-foreground">{initials(t.fullName)}</AvatarFallback></Avatar>
                <div>
                  <p className="text-sm font-semibold">{t.fullName}</p>
                  <p className="text-xs text-muted-foreground">{t.email}</p>
                </div>
              </button>
            ))}

            <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Individuals — self-guided</p>
            {individuals.map((c) => (
              <button key={c.id} onClick={() => loginAs(c.userId, "client")} className="flex w-full items-center gap-3 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-lime">
                <Avatar><AvatarFallback className="bg-lime/20 text-lime-foreground dark:text-lime">{initials(c.name)}</AvatarFallback></Avatar>
                <div>
                  <p className="text-sm font-semibold">{c.name}</p>
                  <p className="text-xs text-muted-foreground">Training solo — no coach</p>
                </div>
              </button>
            ))}

            <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Coached client experience</p>
            {sampleClients.map((c) => (
              <button key={c.id} onClick={() => loginAs(c.userId, "client")} className="flex w-full items-center gap-3 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-lime">
                <Avatar><AvatarFallback>{initials(c.name)}</AvatarFallback></Avatar>
                <div>
                  <p className="text-sm font-semibold">{c.name}</p>
                  <p className="text-xs text-muted-foreground">Client — mobile experience</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
