"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dumbbell } from "lucide-react";

// dnd-kit generates ids from a module-level counter that isn't stable
// between the server render and the client's first render, which trips a
// hydration mismatch — the builder is drag-and-drop only anyway, so it's
// loaded client-side only.
const WorkoutBuilder = dynamic(() => import("@/components/programs/workout-builder").then((m) => m.WorkoutBuilder), {
  ssr: false,
  loading: () => <div className="py-24 text-center text-sm text-muted-foreground">Loading builder…</div>,
});

export default function ProgramBuilderPage() {
  return (
    <React.Suspense fallback={null}>
      <ProgramBuilderContent />
    </React.Suspense>
  );
}

function ProgramBuilderContent() {
  const searchParams = useSearchParams();
  const { trainerId } = useSession();
  const tid = trainerId ?? "trainer_jordan";
  const programId = searchParams.get("program");
  const [selectedId, setSelectedId] = React.useState<string | undefined>(programId ?? undefined);

  const program = selectedId ? repo.getProgram(selectedId) : undefined;

  if (!program) {
    const templates = repo.getProgramTemplates(tid);
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Start a new program</h1>
          <p className="mt-1 text-sm text-muted-foreground">Choose a template to customize, or start from scratch.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {templates.map((t) => (
            <Card key={t.id} className="cursor-pointer transition-colors hover:border-lime/60" onClick={() => setSelectedId(t.id)}>
              <CardContent className="flex items-start gap-3 p-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-secondary"><Dumbbell className="size-4" /></span>
                <div>
                  <p className="font-semibold">{t.name}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{t.description}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        <Button variant="outline" onClick={() => setSelectedId(templates[0]?.id)}>Or start from a blank program</Button>
      </div>
    );
  }

  return <WorkoutBuilder key={program.id} program={program} />;
}
