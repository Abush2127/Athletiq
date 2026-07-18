"use client";

import * as React from "react";
import { Flame } from "lucide-react";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { dateDaysAgo } from "@/lib/data/rng";

export default function ClientHabitsPage() {
  const { clientId } = useSession();
  const habits = repo.getHabitsForClient(clientId!);
  const [overrides, setOverrides] = React.useState<Record<string, boolean>>({});
  const today = dateDaysAgo(0);

  return (
    <div className="space-y-4 px-4 pt-5">
      <h1 className="font-display text-xl font-bold">Habits</h1>
      <div className="space-y-3">
        {habits.map((h) => {
          const recent = h.logs.slice(-14);
          const todayDone = overrides[h.id] ?? recent.find((l) => l.date === today)?.completed ?? false;
          const streak = [...recent].reverse().findIndex((l) => !l.completed);
          const currentStreak = streak === -1 ? recent.length : streak;
          return (
            <Card key={h.id}>
              <CardContent className="p-4">
                <label className="flex items-center gap-3">
                  <Checkbox checked={todayDone} onCheckedChange={(v) => setOverrides((prev) => ({ ...prev, [h.id]: !!v }))} />
                  <div className="flex-1">
                    <p className="text-sm font-semibold">{h.name}</p>
                    <p className="text-xs text-muted-foreground">{h.targetValue ? `Goal: ${h.targetValue} ${h.targetUnit}` : "Daily habit"}</p>
                  </div>
                  <span className="flex items-center gap-1 text-xs font-medium text-warning"><Flame className="size-3.5" /> {currentStreak}d</span>
                </label>
                <div className="mt-3 flex gap-1">
                  {recent.map((l, i) => (
                    <span key={i} className={`h-2 flex-1 rounded-full ${l.completed ? "bg-lime" : "bg-secondary"}`} />
                  ))}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
