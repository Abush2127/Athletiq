"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, ChevronRight, ChevronLeft, Dumbbell, Flame } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/shared/logo";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";

const GOALS = ["Lose weight", "Build muscle", "Get stronger", "General fitness", "Improve endurance", "Move better / mobility"];
const EQUIPMENT = ["Full gym", "Home gym (basic)", "Dumbbells only", "Bodyweight only", "Resistance bands"];
const STEPS = ["Goal", "Experience", "Equipment", "Program"] as const;

export function IndividualOnboarding() {
  const router = useRouter();
  const { switchUser } = useSession();
  const [stepIndex, setStepIndex] = React.useState(0);
  const [goals, setGoals] = React.useState<string[]>(["Build muscle"]);
  const [experience, setExperience] = React.useState<"beginner" | "intermediate" | "advanced">("beginner");
  const [equipment, setEquipment] = React.useState<string[]>(["Home gym (basic)"]);
  const [programId, setProgramId] = React.useState<string | undefined>();

  const templates = repo.getProgramTemplates();
  const progress = Math.round((stepIndex / (STEPS.length - 1)) * 100);

  function toggle(list: string[], setList: (v: string[]) => void, value: string) {
    setList(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  }

  function finish() {
    // Demo mode: signs you in as the seeded self-guided account (Alex
    // Rivera) so you land in an /app that reflects real solo data.
    switchUser("user_client_alex");
    toast.success("You're set up!", { description: "Your first program is ready to start." });
    router.push("/app");
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="flex h-16 items-center px-6"><Logo /></header>

      <div className="mx-auto w-full max-w-xl flex-1 px-6 pb-16">
        <div className="mb-8">
          <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
            <span>Step {stepIndex + 1} of {STEPS.length} — {STEPS[stepIndex]}</span>
            <span>{progress}% complete</span>
          </div>
          <Progress value={progress} />
        </div>

        <Card>
          <CardContent className="p-6 sm:p-8">
            {stepIndex === 0 && (
              <div>
                <Badge variant="power" className="mb-3 gap-1"><Flame className="size-3" /> Solo setup</Badge>
                <h1 className="text-display-black text-2xl">What are you training for?</h1>
                <p className="mt-1 text-sm text-muted-foreground">Pick everything that applies — this shapes what we suggest first.</p>
                <div className="mt-6 flex flex-wrap gap-2">
                  {GOALS.map((g) => {
                    const active = goals.includes(g);
                    return (
                      <button
                        key={g}
                        onClick={() => toggle(goals, setGoals, g)}
                        className={cn("rounded-full border-2 px-4 py-2 text-sm font-bold transition-colors", active ? "border-lime bg-lime/15 text-lime-foreground dark:text-lime" : "border-border text-muted-foreground hover:border-foreground/30")}
                      >
                        {g}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {stepIndex === 1 && (
              <div>
                <h1 className="text-display-black text-2xl">What&apos;s your experience level?</h1>
                <p className="mt-1 text-sm text-muted-foreground">Be honest — programs adjust load and complexity based on this.</p>
                <div className="mt-6 grid gap-3">
                  {(["beginner", "intermediate", "advanced"] as const).map((level) => (
                    <button
                      key={level}
                      onClick={() => setExperience(level)}
                      className={cn("flex items-center justify-between rounded-2xl border-2 p-4 text-left transition-colors", experience === level ? "border-lime bg-lime/10" : "border-border hover:border-foreground/30")}
                    >
                      <div>
                        <p className="text-sm font-bold capitalize">{level}</p>
                        <p className="text-xs text-muted-foreground">
                          {level === "beginner" && "New to structured training, or getting back into it."}
                          {level === "intermediate" && "Training consistently for 6+ months."}
                          {level === "advanced" && "Years of training, comfortable programming intensity yourself."}
                        </p>
                      </div>
                      {experience === level && <Check className="size-5 shrink-0 text-lime-foreground dark:text-lime" />}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {stepIndex === 2 && (
              <div>
                <h1 className="text-display-black text-2xl">What equipment do you have?</h1>
                <p className="mt-1 text-sm text-muted-foreground">We&apos;ll only suggest exercises that fit.</p>
                <div className="mt-6 flex flex-wrap gap-2">
                  {EQUIPMENT.map((e) => {
                    const active = equipment.includes(e);
                    return (
                      <button
                        key={e}
                        onClick={() => toggle(equipment, setEquipment, e)}
                        className={cn("rounded-full border-2 px-4 py-2 text-sm font-bold transition-colors", active ? "border-lime bg-lime/15 text-lime-foreground dark:text-lime" : "border-border text-muted-foreground hover:border-foreground/30")}
                      >
                        {e}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {stepIndex === 3 && (
              <div>
                <h1 className="text-display-black text-2xl">Pick your starting program</h1>
                <p className="mt-1 text-sm text-muted-foreground">From the public template library — swap it anytime once you&apos;re in.</p>
                <div className="mt-6 grid gap-3">
                  {templates.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setProgramId(t.id)}
                      className={cn("flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition-colors", programId === t.id ? "border-lime bg-lime/10" : "border-border hover:border-foreground/30")}
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-secondary"><Dumbbell className="size-4" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold">{t.name}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{t.description}</p>
                        <Badge variant="outline" className="mt-2">{t.durationWeeks} weeks</Badge>
                      </div>
                      {programId === t.id && <Check className="size-5 shrink-0 text-lime-foreground dark:text-lime" />}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-8 flex items-center justify-between border-t-2 border-border pt-5">
              <Button variant="ghost" disabled={stepIndex === 0} onClick={() => setStepIndex((i) => Math.max(0, i - 1))}>
                <ChevronLeft /> Back
              </Button>
              {stepIndex < STEPS.length - 1 ? (
                <Button onClick={() => setStepIndex((i) => i + 1)}>Continue <ChevronRight /></Button>
              ) : (
                <Button variant="lime" disabled={!programId} onClick={finish}>Start training <ChevronRight /></Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
