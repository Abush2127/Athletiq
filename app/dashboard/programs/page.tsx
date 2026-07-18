"use client";

import Link from "next/link";
import { Plus, Dumbbell, Copy, Users } from "lucide-react";
import { useSession } from "@/lib/session";
import * as repo from "@/lib/data/repo";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export default function ProgramsPage() {
  const { trainerId } = useSession();
  const tid = trainerId ?? "trainer_jordan";
  const templates = repo.getProgramTemplates(tid);
  const clientPrograms = repo.getClientPrograms(tid);

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Programs</h1>
          <p className="mt-1 text-sm text-muted-foreground">Templates you can reuse, and programs currently assigned to clients.</p>
        </div>
        <Button asChild><Link href="/dashboard/programs/builder"><Plus /> New program</Link></Button>
      </div>

      <section>
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Templates</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((p) => (
            <Card key={p.id} className="flex h-full flex-col transition-colors hover:border-lime/60">
              <CardContent className="flex flex-1 flex-col p-4">
                <div className="flex items-center gap-2">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-secondary"><Dumbbell className="size-4" /></span>
                  <Badge variant="outline">{p.durationWeeks} weeks</Badge>
                </div>
                <p className="mt-3 font-semibold">{p.name}</p>
                <p className="mt-1 flex-1 text-sm text-muted-foreground">{p.description}</p>
                <div className="mt-4 flex gap-2">
                  <Button size="sm" variant="outline" asChild><Link href={`/dashboard/programs/builder?program=${p.id}`}>Edit</Link></Button>
                  <Button size="sm" variant="ghost" onClick={() => toast.success("Template duplicated")}><Copy className="size-3.5" /> Duplicate</Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Assigned to clients</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {clientPrograms.map((p) => {
            const client = p.clientId ? repo.getClient(p.clientId) : undefined;
            return (
              <Card key={p.id} className="flex h-full flex-col transition-colors hover:border-lime/60">
                <CardContent className="flex flex-1 flex-col p-4">
                  <div className="flex items-center justify-between">
                    <Badge variant={p.status === "active" ? "success" : "secondary"} className="capitalize">{p.status}</Badge>
                    <Badge variant="outline">{p.durationWeeks} weeks</Badge>
                  </div>
                  <p className="mt-3 font-semibold">{p.name}</p>
                  {client && <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground"><Users className="size-3.5" /> {client.name}</p>}
                  <p className="mt-1 flex-1 text-sm text-muted-foreground">{p.goal}</p>
                  <Button size="sm" variant="outline" className="mt-4 w-fit" asChild><Link href={`/dashboard/programs/builder?program=${p.id}`}>Open in builder</Link></Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
